// Canonical protected admin workspace prefix (FW-P16.1).
// NOTE: Navigation path only. Real protection is enforced by authenticated
// membership in public.admin_principals, server checks, and Supabase RLS.
export const ADMIN_BASE = '/operations/console';

export function adminPath(sub = ''): string {
  const clean = sub.replace(/^\/+/, '');
  return clean ? `${ADMIN_BASE}/${clean}` : ADMIN_BASE;
}

export function isAdminPath(loc: string): boolean {
  return loc === ADMIN_BASE || loc.startsWith(`${ADMIN_BASE}/`);
}

export function isRetiredAdminPath(loc: string): boolean {
  return loc === '/admin' || loc.startsWith('/admin/');
}
