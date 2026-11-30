import { randomInt } from 'node:crypto';

import { getFirestore } from 'firebase-admin/firestore';
import { onDocumentWritten } from 'firebase-functions/firestore';

import { VARIANTS, type Variant } from './config';
import { logServerEvent } from './events';

// Puts each new profile in an A/B group (required vs. optional verification).
// Sign-ups are taken in pairs: the first person in a pair gets a random group and the second
// gets the other one. Groups stay even with few testers, and sign-up order doesn't decide
// anyone's group.
// Profiles from before Sprint 4 get a group on their next write.
export const assignVariant = onDocumentWritten('users/{uid}', async (event) => {
  const after = event.data?.after;
  if (!after?.exists || after.get('variant')) return;

  const uid = event.params.uid;
  const db = getFirestore();
  const counterRef = db.doc('meta/experiment');
  await db.runTransaction(async (tx) => {
    const [counter, user] = await Promise.all([tx.get(counterRef), tx.get(after.ref)]);
    if (!user.exists || user.get('variant')) return;
    const n = (counter.get('assigned') as number | undefined) ?? 0;
    const waiting = counter.get('nextInPair') as Variant | null | undefined;

    let variant: Variant;
    let nextInPair: Variant | null;
    if (waiting && VARIANTS.includes(waiting)) {
      variant = waiting;
      nextInPair = null;
    } else {
      variant = VARIANTS[randomInt(VARIANTS.length)];
      nextInPair = VARIANTS.find((v) => v !== variant)!;
    }

    tx.set(counterRef, { assigned: n + 1, nextInPair }, { merge: true });
    tx.update(after.ref, { variant });
    logServerEvent('variant_assigned', uid, { variant, pair: Math.floor(n / 2) + 1 }, tx);
  });
});
