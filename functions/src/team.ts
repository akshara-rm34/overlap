import { Timestamp, getFirestore } from 'firebase-admin/firestore';
import { onCall } from 'firebase-functions/https';

import { requireAdmin } from './admin';
import { ADMIN_UIDS, STUDY_START } from './config';

// Team dashboard (Sprint 5). The admin interface reads these instead of the team running
// scripts: employer inquiries from the sponsors page, and the headline test numbers.

export type Inquiry = {
  id: string;
  name: string;
  organization: string;
  email: string;
  role: string;
  interns: string | null;
  message: string | null;
  createdAt: string | null; // ISO
};

export const listSponsorInquiries = onCall({ invoker: 'public' }, async (req) => {
  requireAdmin(req.auth);
  const snap = await getFirestore()
    .collection('sponsorInquiries')
    .orderBy('createdAt', 'desc')
    .limit(200)
    .get();
  const inquiries: Inquiry[] = snap.docs.map((d) => {
    const createdAt = d.get('createdAt') as Timestamp | undefined;
    return {
      id: d.id,
      name: d.get('name'),
      organization: d.get('organization'),
      email: d.get('email'),
      role: d.get('role'),
      interns: d.get('interns') ?? null,
      message: d.get('message') ?? null,
      createdAt: createdAt ? createdAt.toDate().toISOString() : null,
    };
  });
  return { inquiries };
});

type Ev = {
  uid: string;
  name: string;
  props: Record<string, unknown>;
  ts: number;
};

// "n of d". The app turns these into percentages.
type Count = { n: number; d: number };
const count = (n: number, d: number): Count => ({ n, d });

export type GroupStats = {
  signups: number;
  verified: Count;
  firstMessage: Count; // sign-ups who started at least one conversation
};

export type TeamStats = {
  since: string;
  events: number;
  groups: { required: GroupStats; optional: GroupStats; all: GroupStats };
  conversations: { started: number; replied: Count; twoWay: Count };
  ratings: { yes: number; not_sure: number; no: number };
  letters: {
    pending: number;
    reviewed: number;
    approved: number;
    medianHandsOnMinutes: number | null;
  };
  matches: { zeroMatchPeople: Count };
  alerts: { messageEmails: number; newMatchSignups: number };
  foundHousing: number;
  inquiries: number;
};

function median(xs: number[]): number | null {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

// The same definitions as scripts/funnel.ts, cut down to what the team checks day to day.
// Team accounts are left out.
export const getTeamStats = onCall({ invoker: 'public' }, async (req) => {
  requireAdmin(req.auth);
  const db = getFirestore();
  const from = Timestamp.fromDate(new Date(`${STUDY_START}T00:00:00`));

  const [eventSnap, pendingSnap, inquirySnap] = await Promise.all([
    db.collection('events').where('ts', '>=', from).get(),
    db.collection('private').where('offerLetterStatus', '==', 'pending').count().get(),
    db.collection('sponsorInquiries').count().get(),
  ]);

  const events: Ev[] = eventSnap.docs
    .map((d) => ({
      uid: d.get('uid') as string,
      name: d.get('name') as string,
      props: (d.get('props') as Record<string, unknown>) ?? {},
      ts: (d.get('ts') as Timestamp | null)?.toMillis() ?? 0,
    }))
    .filter((e) => !ADMIN_UIDS.includes(e.uid))
    .sort((a, b) => a.ts - b.ts);

  const byName = (name: string) => events.filter((e) => e.name === name);
  const uidsOf = (name: string) => new Set(byName(name).map((e) => e.uid));

  // ---- A/B groups ----
  const variantOf = new Map<string, string>();
  for (const e of byName('variant_assigned')) variantOf.set(e.uid, String(e.props.variant));
  const signups = uidsOf('signup');
  const verified = uidsOf('verify_completed');
  const msgs = byName('message_sent');
  const firsts = msgs.filter((e) => e.props.isFirstInConversation === true);
  const starters = new Set(firsts.map((e) => e.uid));

  function group(g: 'required' | 'optional' | 'all'): GroupStats {
    const base = [...signups].filter((u) => g === 'all' || variantOf.get(u) === g);
    return {
      signups: base.length,
      verified: count(base.filter((u) => verified.has(u)).length, base.length),
      firstMessage: count(base.filter((u) => starters.has(u)).length, base.length),
    };
  }

  // ---- conversations ----
  const byConv = new Map<string, Ev[]>();
  for (const e of msgs) {
    const id = String(e.props.convId);
    byConv.set(id, [...(byConv.get(id) ?? []), e]);
  }
  let replied = 0;
  let twoWay = 0;
  for (const [convId, list] of byConv) {
    if (list.some((e) => e.uid !== list[0].uid)) replied++;
    if (convId.split('_').every((u) => list.filter((e) => e.uid === u).length >= 2)) twoWay++;
  }

  // ---- "Good match?" (last answer per person per conversation) ----
  const lastRating = new Map<string, string>();
  for (const e of byName('match_rating'))
    lastRating.set(`${e.uid}|${e.props.convId}`, String(e.props.rating));
  const ratings = { yes: 0, not_sure: 0, no: 0 };
  for (const r of lastRating.values()) if (r in ratings) ratings[r as keyof typeof ratings]++;

  // ---- offer letters ----
  const reviews = byName('letter_reviewed');
  const handsOn = reviews
    .map((e) => e.props.handsOnSeconds)
    .filter((x): x is number => typeof x === 'number');
  const med = median(handsOn);

  // ---- match list, alerts, housing ----
  const searchers = uidsOf('search');
  const zeroPeople = new Set(
    byName('search')
      .filter((e) => e.props.matchCount === 0)
      .map((e) => e.uid),
  );
  const lastHousing = new Map<string, boolean>();
  for (const e of byName('found_housing_set'))
    lastHousing.set(e.uid, e.props.foundHousing === true);

  const stats: TeamStats = {
    since: STUDY_START,
    events: events.length,
    groups: {
      required: group('required'),
      optional: group('optional'),
      all: group('all'),
    },
    conversations: {
      started: byConv.size,
      replied: count(replied, byConv.size),
      twoWay: count(twoWay, byConv.size),
    },
    ratings,
    letters: {
      pending: pendingSnap.data().count,
      reviewed: reviews.length,
      approved: reviews.filter((e) => e.props.decision === 'approved').length,
      medianHandsOnMinutes: med === null ? null : Math.round((med / 60) * 10) / 10,
    },
    matches: { zeroMatchPeople: count(zeroPeople.size, searchers.size) },
    alerts: {
      messageEmails: byName('alert_sent').filter((e) => e.props.kind === 'message').length,
      newMatchSignups: uidsOf('match_alert_signup').size,
    },
    foundHousing: [...lastHousing.values()].filter(Boolean).length,
    inquiries: inquirySnap.data().count,
  };
  return stats;
});
