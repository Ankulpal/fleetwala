import type { UserRoleStatus } from './repo';

type SetupState = Pick<UserRoleStatus, 'isEmployer' | 'isAdmin' | 'isWorker' | 'onboarded' | 'phoneVerified' | 'employerOrg' | 'workerProfile'>;
type Identity = { app_metadata?: Record<string, unknown>; user_metadata?: Record<string, unknown> };

// UI routing only. Membership and posting rights are enforced by the server.
// A first-time Google signup may lack the role field used by email signup.
export function isEmployerFlow(status: SetupState, user?: Identity | null) {
  if (status.isAdmin) return false;
  if (status.isEmployer || status.employerOrg) return true;
  return status.isWorker && !status.onboarded && !status.workerProfile &&
    user?.app_metadata?.provider === 'google' && !user.user_metadata?.role;
}

export const COMPANY_SETUP = '/onboarding/employer';

export function employerDestination(status: Pick<SetupState, 'phoneVerified' | 'employerOrg'>, next?: string | null) {
  // Only return to an employer page or an explicit team invitation, never back to OTP.
  const local = next && !/[\\\r\n]/.test(next) && !/(?:^|\/)\.{1,2}(?:\/|$)/.test(next) ? next : '';
  const invite = /^\/invite\/[a-zA-Z0-9_-]+$/.test(local);
  const workspace = /^\/employer(?:\/[a-zA-Z0-9_-]+)*$/.test(local);
  const target = invite ? local : !status.employerOrg?.id ? COMPANY_SETUP : workspace ? local : '/employer';
  return status.phoneVerified ? target : `/verify-mobile?next=${encodeURIComponent(target)}`;
}
