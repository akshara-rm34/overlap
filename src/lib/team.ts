import { useAuth } from './auth';
import { ADMIN_UIDS } from '../../functions/src/config';

// Team (admin) accounts skip setup: no dates, checklist, or verification. They're only used to
// review offer letters, which the server still checks on every call.
export function useIsAdmin(): boolean {
  const { user } = useAuth();
  return !!user && ADMIN_UIDS.includes(user.uid);
}
