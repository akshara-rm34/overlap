import { HttpsError } from 'firebase-functions/https';

import { ADMIN_UIDS } from './config';

// Every team-only function calls this first.
export function requireAdmin(auth: { uid: string } | undefined): string {
  if (!auth) throw new HttpsError('unauthenticated', 'Please sign in first.');
  if (!ADMIN_UIDS.includes(auth.uid)) {
    throw new HttpsError('permission-denied', 'Only the Overlap team can do this.');
  }
  return auth.uid;
}
