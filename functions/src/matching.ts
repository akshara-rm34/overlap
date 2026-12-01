import { FieldValue, getFirestore, type DocumentData } from 'firebase-admin/firestore';
import { logger } from 'firebase-functions';
import { onDocumentWritten } from 'firebase-functions/firestore';

import { alertNewMatch } from './alerts';
import { ADMIN_UIDS } from './config';
import { EMAIL_SECRET } from './email';
import { budgetFit, computeOverlap, type BudgetFit, type Overlap } from './overlap';

// Any of these changing means the matches (or the card copied into them) need rebuilding.
const WATCHED = [
  'displayName',
  'city',
  'startDate',
  'endDate',
  'budgetMin',
  'budgetMax',
  'housingStatus',
  'verified',
  'verificationMethod',
  'company',
  'variant',
  'foundHousing',
] as const;

function hasStay(u: DocumentData | undefined): u is DocumentData {
  return !!u && !!u.city && !!u.startDate && !!u.endDate;
}

// Who shows up in other people's lists: verified users, plus everyone in the optional group
// (they have full access before verifying). Unverified users in the required group can browse
// their matches but don't appear to others until they verify. People who marked "Found housing"
// are hidden, which also blocks new conversations with them (starting one needs a match).
// Team accounts (ADMIN_UIDS) never show up in anyone's matches.
function listable(u: DocumentData | undefined, uid: string): u is DocumentData {
  return (
    hasStay(u) &&
    !ADMIN_UIDS.includes(uid) &&
    u.foundHousing !== true &&
    (u.verified === true || u.variant === 'optional')
  );
}

// The limited profile copied into each match. Users who are still verifying only see this,
// since the rules don't let them read full profiles.
export type MatchCardData = {
  firstName: string;
  company: string | null;
  verificationMethod: 'work_email' | 'offer_letter' | null;
  startDate: string;
  endDate: string;
  budgetMin: number | null;
  budgetMax: number | null;
  housingStatus: string | null;
};

function hasFullAccess(u: DocumentData | undefined): boolean {
  return u?.verified === true || u?.variant === 'optional';
}

// The card shows first name only. Company is left off for viewers who haven't verified yet,
// since first name + company + city can be enough to find someone in a small intern class.
function cardFor(u: DocumentData, viewer: DocumentData | undefined): MatchCardData {
  const name = typeof u.displayName === 'string' ? u.displayName.trim() : '';
  return {
    firstName: name.split(/\s+/)[0] || 'Someone',
    company: u.verified === true && hasFullAccess(viewer) ? (u.company ?? null) : null,
    verificationMethod: u.verified === true ? (u.verificationMethod ?? null) : null,
    startDate: u.startDate,
    endDate: u.endDate,
    budgetMin: u.budgetMin ?? null,
    budgetMax: u.budgetMax ?? null,
    housingStatus: u.housingStatus ?? null,
  };
}

type Pair = Overlap & { budgetFit: BudgetFit };

// Rebuilds a user's matches in both directions when their stay, budget, card, or access changes.
//   matches/{uid}/items/{other}  = people this user sees (other is listable)
//   matches/{other}/items/{uid}  = this user in other people's lists (this user is listable)
export const computeMatches = onDocumentWritten(
  { document: 'users/{uid}', secrets: [EMAIL_SECRET] },
  async (event) => {
    const uid = event.params.uid;
    const before = event.data?.before.data();
    const after = event.data?.after.data();

    const changed = WATCHED.some((k) => before?.[k] !== after?.[k]);
    if (!changed) return;

    const db = getFirestore();
    const mine = db.collection(`matches/${uid}/items`);

    // Everyone in the same city whose dates overlap, regardless of access.
    const pairs = new Map<string, { pair: Pair; other: DocumentData }>();
    if (hasStay(after)) {
      const sameCity = await db.collection('users').where('city', '==', after.city).get();
      for (const doc of sameCity.docs) {
        if (doc.id === uid) continue;
        const other = doc.data();
        if (!hasStay(other)) continue;
        const overlap = computeOverlap(after as never, other as never);
        if (overlap)
          pairs.set(doc.id, { pair: { ...overlap, budgetFit: budgetFit(after, other) }, other });
      }
    }

    const [existingMine, pointingAtMe] = await Promise.all([
      mine.get(),
      db.collectionGroup('items').where('otherUid', '==', uid).get(),
    ]);

    const batch = db.batch();
    const computedAt = FieldValue.serverTimestamp();
    let shown = 0;
    let listedFor = 0;

    // New matches, for the "email me when a match appears" alert: [owner uid, owner, other].
    const alerts: [string, DocumentData, DocumentData][] = [];
    const hadMine = new Set(existingMine.docs.map((d) => d.id));
    const hadTheirs = new Set(pointingAtMe.docs.map((d) => d.ref.parent.parent?.id));

    // My list.
    const keepMine = new Set<string>();
    for (const [otherUid, { pair, other }] of pairs) {
      if (!listable(other, otherUid)) continue;
      keepMine.add(otherUid);
      if (!hadMine.has(otherUid) && after?.notifyNewMatches === true)
        alerts.push([uid, after, other]);
      batch.set(mine.doc(otherUid), { otherUid, ...pair, card: cardFor(other, after), computedAt });
      shown++;
    }
    for (const doc of existingMine.docs) {
      if (!keepMine.has(doc.id)) batch.delete(doc.ref);
    }

    // Me in other people's lists.
    const keepTheirs = new Set<string>();
    if (listable(after, uid)) {
      for (const [otherUid, { pair, other }] of pairs) {
        keepTheirs.add(otherUid);
        if (!hadTheirs.has(otherUid) && other.notifyNewMatches === true) {
          alerts.push([otherUid, other, after]);
        }
        batch.set(db.doc(`matches/${otherUid}/items/${uid}`), {
          otherUid: uid,
          ...pair,
          card: cardFor(after, other),
          computedAt,
        });
        listedFor++;
      }
    }
    for (const doc of pointingAtMe.docs) {
      const owner = doc.ref.parent.parent?.id; // matches/{owner}/items/{uid}
      if (owner && !keepTheirs.has(owner)) batch.delete(doc.ref);
    }

    await batch.commit();
    logger.info('computeMatches', { uid, shown, listedFor, alerts: alerts.length });

    // One alert per person, even if several matches appeared at once.
    const seen = new Set<string>();
    for (const [to, owner, other] of alerts) {
      if (seen.has(to)) continue;
      seen.add(to);
      await alertNewMatch(to, owner, other);
    }
  },
);
