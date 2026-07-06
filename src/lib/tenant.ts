/**
 * Tenant resolver utility.
 *
 * Reads the current hostname and looks up the matching tenant
 * from the `tenants` table in Supabase. This runs at app startup
 * (before auth) so it uses the public anon key with no auth.
 */
import { createClient } from '@supabase/supabase-js';

export type Tenant = {
  id: string;
  slug: string;
  name: string;
  tagline: string | null;
  logo_url: string | null;
  primary_color: string;
  domains: string[];
};

function getPublicSupabaseClient() {
  const url = import.meta.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
  const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) throw new Error('Missing Supabase env vars');
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

/**
 * Resolves a tenant from the given hostname.
 * Returns null if no tenant matches (misconfigured domain).
 */
export async function resolveTenantByHostname(hostname: string): Promise<Tenant | null> {
  try {
    const client = getPublicSupabaseClient();
    const { data, error } = await client
      .from('tenants')
      .select('id, slug, name, tagline, logo_url, primary_color, domains')
      .contains('domains', [hostname])
      .maybeSingle();

    if (error || !data) return null;
    return data as Tenant;
  } catch {
    return null;
  }
}

/**
 * Applies a tenant's primary_color as a CSS custom property on <html>.
 * This is called once after the tenant is resolved.
 */
export function applyTenantBranding(tenant: Tenant) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;

  // Set the CSS variables directly. Tailwind v4 natively supports valid CSS colors
  // (like hex) in these variables, unlike older versions that required raw values.
  root.style.setProperty('--tenant-primary', tenant.primary_color);
  root.style.setProperty('--primary', tenant.primary_color);
  root.style.setProperty('--sidebar-primary', tenant.primary_color);
  root.style.setProperty('--ring', tenant.primary_color);
}
