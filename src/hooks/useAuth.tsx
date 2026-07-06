import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import type { Session, User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { registerSession, cleanupSessionGuard } from "@/lib/session-guard";
import { resolveTenantByHostname } from "@/lib/tenant";

export type AppRole = "superadmin" | "admin" | "teacher" | "student";

type AuthCtx = {
  user: User | null;
  session: Session | null;
  roles: AppRole[];
  loading: boolean;
  signOut: () => Promise<void>;
  refreshRoles: () => Promise<void>;
  hasRole: (r: AppRole) => boolean;
  hasAnyRole: (rs: AppRole[]) => boolean;
  isAdmin: boolean;
};

const Ctx = createContext<AuthCtx | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [roles, setRoles] = useState<AppRole[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchRoles = async (uid: string) => {
    const { data } = await supabase.from("user_roles").select("role").eq("user_id", uid);
    setRoles((data ?? []).map((r) => r.role as AppRole));
  };

  useEffect(() => {
    const handleSession = async (s: Session | null) => {
      if (s?.user) {
        // Enforce tenant isolation on auth state change
        const hostname = typeof window !== 'undefined' ? window.location.hostname : 'localhost';
        const currentTenant = await resolveTenantByHostname(hostname);
        
        // Fetch the user's profile to check their assigned tenant
        const { data: profile } = await supabase
          .from("profiles")
          .select("tenant_id")
          .eq("id", s.user.id)
          .single();

        if (!currentTenant || !profile || profile.tenant_id !== currentTenant.id) {
          console.error("Tenant mismatch or unresolvable! Signing out.");
          await supabase.auth.signOut();
          setSession(null);
          setUser(null);
          setRoles([]);
          cleanupSessionGuard();
          setLoading(false);
          return; // Abort
        }

        setSession(s);
        setUser(s.user);
        
        setTimeout(() => { 
          fetchRoles(s.user.id); 
          registerSession(s.user.id, () => supabase.auth.signOut());
        }, 0);
      } else {
        setSession(null);
        setUser(null);
        setRoles([]);
        cleanupSessionGuard();
      }
    };

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_e, s) => {
      handleSession(s);
    });

    supabase.auth.getSession().then(({ data: { session: s } }) => {
      if (s?.user) {
        // Verify tenant before setting initial session
        const hostname = typeof window !== 'undefined' ? window.location.hostname : 'localhost';
        resolveTenantByHostname(hostname).then(currentTenant => {
           supabase.from("profiles").select("tenant_id").eq("id", s.user.id).single()
             .then(({ data: profile }) => {
                if (!currentTenant || !profile || profile.tenant_id !== currentTenant.id) {
                   supabase.auth.signOut().then(() => { setLoading(false); });
                   return;
                }
                setSession(s);
                setUser(s.user);
                fetchRoles(s.user.id).finally(() => {
                  setLoading(false);
                  registerSession(s.user.id, () => supabase.auth.signOut());
                });
             });
        });
      } else {
        setLoading(false);
      }
    });

    return () => {
      subscription.unsubscribe();
      cleanupSessionGuard();
    };
  }, []);

  const value: AuthCtx = {
    user, session, roles, loading,
    signOut: async () => { 
      cleanupSessionGuard();
      await supabase.auth.signOut(); 
    },
    refreshRoles: async () => { if (user) await fetchRoles(user.id); },
    hasRole: (r) => roles.includes(r),
    hasAnyRole: (rs) => rs.some((r) => roles.includes(r)),
    isAdmin: roles.includes("admin") || roles.includes("superadmin"),
  };

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useAuth must be used within AuthProvider");
  return v;
}
