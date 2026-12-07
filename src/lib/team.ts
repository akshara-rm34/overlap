import { router } from 'expo-router';
import { httpsCallable } from 'firebase/functions';

import { useAuth } from './auth';
import { functions } from './firebase';
import { ADMIN_UIDS } from '../../functions/src/config';
import type { Inquiry, TeamStats } from '../../functions/src/team';

export type { Inquiry, TeamStats };

// Team (admin) accounts skip setup: no dates, checklist, or verification. They get the team
// dashboard instead (offer letters, employer inquiries, test results). The server checks the
// admin list on every team call; this only decides which screens to show.
export function useIsAdmin(): boolean {
  const { user } = useAuth();
  return !!user && ADMIN_UIDS.includes(user.uid);
}

const statsFn = httpsCallable<void, TeamStats>(functions, 'getTeamStats');
const inquiriesFn = httpsCallable<void, { inquiries: Inquiry[] }>(
  functions,
  'listSponsorInquiries',
);

export async function getTeamStats() {
  return (await statsFn()).data;
}

export async function listSponsorInquiries() {
  return (await inquiriesFn()).data.inquiries;
}

// "3 of 4 (75%)", or "—" when there's nothing to divide by.
export function share({ n, d }: { n: number; d: number }, withCounts = true): string {
  if (!d) return '—';
  const p = `${Math.round((n / d) * 100)}%`;
  return withCounts ? `${p} (${n} of ${d})` : p;
}

// Back link for team pages. A page opened straight from a link has nothing to go back to.
export const teamBack = {
  label: 'Team dashboard',
  onPress: () => (router.canGoBack() ? router.back() : router.replace('/')),
};

export const INQUIRY_ROLES: Record<string, string> = {
  employer: 'Employer',
  career_center: 'Career center',
  other: 'Other',
};

export const INQUIRY_INTERNS: Record<string, string> = {
  under_10: 'under 10 interns',
  '10_50': '10–50 interns',
  '50_200': '50–200 interns',
  over_200: '200+ interns',
  not_sure: 'intern count not sure',
};
