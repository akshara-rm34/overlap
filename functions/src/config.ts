// All tunable values live here: blocklists, the company map, admins, and thresholds.

// Sign-up emails can be personal, but these can't be used to verify.
export const PERSONAL_EMAIL_DOMAINS = [
  'gmail.com',
  'yahoo.com',
  'outlook.com',
  'hotmail.com',
  'icloud.com',
  'aol.com',
  'proton.me',
  'protonmail.com',
];

// A school email doesn't prove relocation. Set to false to allow .edu addresses.
export const BLOCK_EDU = true;

// Work email domain -> company name shown on profiles.
// Domains not listed here show the domain itself (e.g. "acme.com").
export const COMPANY_NAMES: Record<string, string> = {
  'amazon.com': 'Amazon',
  'apple.com': 'Apple',
  'google.com': 'Google',
  'meta.com': 'Meta',
  'microsoft.com': 'Microsoft',
  'delta.com': 'Delta',
  'homedepot.com': 'The Home Depot',
  'coca-cola.com': 'Coca-Cola',
  'ncr.com': 'NCR',
  'ramp.com': 'Ramp',
};

// uids allowed to review offer letters (Firebase console > Authentication shows each uid).
// These accounts are also left out of the funnel numbers.
export const ADMIN_UIDS: string[] = [
  'Q9CRCccueBeSFZ2KA2fz7OUkoGU2', // Akshara
];

// Events before this date (dry runs, earlier sprints) are left out of the team stats page and the
// analysis scripts. Set it to the day the current sprint's test starts.
export const STUDY_START = '2026-11-10';

export const VERIFICATION = {
  codeTtlMinutes: 10,
  maxAttempts: 5,
  maxSendsPerHour: 3,
};

// A/B test. Sign-ups are randomized within pairs (see experiment.ts).
//   required: verify before opening full profiles or messaging (can browse limited match cards)
//   optional: full access right away; verifying adds a badge
export const VARIANTS = ['required', 'optional'] as const;
export type Variant = (typeof VARIANTS)[number];

// Used by computeMatches.
export const MATCHING = {
  fullOverlapShare: 0.8, // full = overlap is at least 80% of the shorter stay
  minPartialDays: 14,
};

// Email alerts (alerts.ts).
export const ALERTS = {
  messageCooldownHours: 6, // at most one message email per conversation in this window
  appUrl: 'https://overlap-cs4261.web.app',
};
