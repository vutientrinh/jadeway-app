/**
 * Staff accounts (`ADMIN`, `FINANCE`, `SUPPORT`) belong to the web back office; the app has no admin screens
 * (DESIGN-PLAN-v2 D3). The root layout swaps the whole navigator for the "back office" notice when the signed-in
 * account is staff, so no shopper route can be reached by tab, link or deep link.
 */
import { useQuery } from '@tanstack/react-query';
import type { User } from '@web/features/banking/types';
import { apiRequest } from './api';
import { useAuth } from './session';

const STAFF_ROLES = ['ADMIN', 'FINANCE', 'SUPPORT'] as const;

export function isStaffAccount(user: Pick<User, 'roles'> | null | undefined): boolean {
  return Boolean(user?.roles?.some((role) => (STAFF_ROLES as readonly string[]).includes(role)));
}

export type AccountKind = 'guest' | 'checking' | 'shopper' | 'staff';

/**
 * Who is signed in. `checking` lasts only until the first `/me` answer; if that request fails the app carries on as a
 * shopper (the API still refuses staff-only data, and every shopper call is checked server-side).
 */
export function useAccountKind(): AccountKind {
  const auth = useAuth();
  const me = useQuery({ queryKey: ['me'], queryFn: () => apiRequest<User>('/me'), enabled: auth.authenticated, staleTime: 30_000 });
  if (!auth.authenticated) return 'guest';
  if (me.data) return isStaffAccount(me.data) ? 'staff' : 'shopper';
  return me.isPending ? 'checking' : 'shopper';
}
