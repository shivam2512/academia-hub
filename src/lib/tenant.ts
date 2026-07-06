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

  // Convert hex color to HSL for the CSS variable system
  root.style.setProperty('--tenant-primary', tenant.primary_color);

  // Override the Tailwind/shadcn primary hue by injecting a style tag
  // We do this because shadcn uses HSL CSS vars like --primary: H S% L%
  const hsl = hexToHsl(tenant.primary_color);
  if (hsl) {
    root.style.setProperty('--primary', `${hsl.h} ${hsl.s}% ${hsl.l}%`);
    root.style.setProperty('--sidebar-primary', `${hsl.h} ${hsl.s}% ${hsl.l}%`);
    root.style.setProperty('--ring', `${hsl.h} ${hsl.s}% ${hsl.l}%`);
  }
}

function hexToHsl(hex: string): { h: number; s: number; l: number } | null {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  if (!result) return null;

  let r = parseInt(result[1], 16) / 255;
  let g = parseInt(result[2], 16) / 255;
  let b = parseInt(result[3], 16) / 255;

  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  let h = 0, s = 0;
  const l = (max + min) / 2;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r: h = ((g - b) / d + (g < b ? 6 : 0)) / 6; break;
      case g: h = ((b - r) / d + 2) / 6; break;
      case b: h = ((r - g) / d + 4) / 6; break;
    }
  }

  return {
    h: Math.round(h * 360),
    s: Math.round(s * 100),
    l: Math.round(l * 100),
  };
}
