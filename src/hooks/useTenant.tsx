import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import { resolveTenantByHostname, applyTenantBranding, type Tenant } from '@/lib/tenant';

type TenantCtx = {
  tenant: Tenant | null;
  loading: boolean;
  error: string | null;
};

const Ctx = createContext<TenantCtx | undefined>(undefined);

/**
 * TenantProvider — place this at the very root of the app (in __root.tsx),
 * wrapping AuthProvider. It resolves the current tenant from the hostname
 * and provides branding data to all child components.
 */
export function TenantProvider({ children }: { children: ReactNode }) {
  const [tenant, setTenant] = useState<Tenant | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const hostname =
      typeof window !== 'undefined' ? window.location.hostname : 'localhost';

    resolveTenantByHostname(hostname)
      .then((t) => {
        if (t) {
          setTenant(t);
          applyTenantBranding(t);
        } else {
          setError(`No tenant configured for domain: ${hostname}`);
        }
      })
      .catch((e) => setError(String(e)))
      .finally(() => setLoading(false));
  }, []);

  return <Ctx.Provider value={{ tenant, loading, error }}>{children}</Ctx.Provider>;
}

/**
 * useTenant — access the current tenant's branding and metadata.
 * Must be used inside TenantProvider.
 */
export function useTenant() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useTenant must be used within TenantProvider');
  return v;
}
