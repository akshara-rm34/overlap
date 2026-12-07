import { getAuth } from 'firebase-admin/auth';
import { FieldValue, Timestamp, getFirestore, type DocumentData } from 'firebase-admin/firestore';
import { logger } from 'firebase-functions';
import { onDocumentCreated } from 'firebase-functions/firestore';

import { ALERTS } from './config';
import { EMAIL_SECRET, sendEmail } from './email';
import { logServerEvent } from './events';

// Email alerts (Sprint 5). Runs on the server, separate from the app, so people who only use
// the web version (no push notifications) still find out about replies and new matches.
// Emails never include message text.

function firstName(u: DocumentData | undefined): string {
  const name = typeof u?.displayName === 'string' ? u.displayName.trim() : '';
  return name.split(/\s+/)[0] || 'Someone';
}

async function emailFor(uid: string): Promise<string | null> {
  try {
    return (await getAuth().getUser(uid)).email ?? null;
  } catch {
    return null;
  }
}

const MESSAGE_FOOTER = `\n\nOpen Overlap to read it: ${ALERTS.appUrl}\nYou can turn off these emails on your profile.`;
const MATCH_FOOTER = `\n\nOpen Overlap to see their profile: ${ALERTS.appUrl}\nThis is the one email you asked for. We won’t send more about new matches.`;

// One email per conversation per cooldown, so a back-and-forth doesn't flood someone's inbox.
export const alertOnMessage = onDocumentCreated(
  { document: 'conversations/{convId}/messages/{msgId}', secrets: [EMAIL_SECRET] },
  async (event) => {
    const { convId } = event.params;
    const senderId = event.data?.get('senderId') as string | undefined;
    if (!senderId) return;
    const [a, b] = convId.split('_');
    const to = a === senderId ? b : a;

    const db = getFirestore();
    const [sender, recipient] = await Promise.all([
      db.doc(`users/${senderId}`).get(),
      db.doc(`users/${to}`).get(),
    ]);
    if (!recipient.exists || recipient.get('emailAlerts') === false) return;

    const logRef = db.doc(`alertLog/${to}_${convId}`);
    const cooldownMs = ALERTS.messageCooldownHours * 3_600_000;
    const ok = await db.runTransaction(async (tx) => {
      const last = (await tx.get(logRef)).get('lastSentAt') as Timestamp | undefined;
      if (last && Date.now() - last.toMillis() < cooldownMs) return false;
      tx.set(logRef, { lastSentAt: FieldValue.serverTimestamp() });
      return true;
    });
    if (!ok) return;

    const address = await emailFor(to);
    if (!address) return;
    const name = firstName(sender.data());
    try {
      await sendEmail({
        to: address,
        subject: `${name} sent you a message on Overlap`,
        text: `Hi ${firstName(recipient.data())},\n\n${name} sent you a message on Overlap.${MESSAGE_FOOTER}`,
      });
      await logServerEvent('alert_sent', to, { kind: 'message', convId, otherUid: senderId });
    } catch (err) {
      logger.error('alertOnMessage failed', { to, convId, err: String(err) });
    }
  },
);

// Called by computeMatches for each person who just got a new match and asked to be told.
// It's a one-time alert: the sign-up is cleared after sending.
export async function alertNewMatch(uid: string, owner: DocumentData, other: DocumentData) {
  const address = await emailFor(uid);
  if (!address) return;
  try {
    await sendEmail({
      to: address,
      subject: 'You have a new roommate match on Overlap',
      text: `Hi ${firstName(owner)},\n\n${firstName(other)} is looking for a roommate in ${owner.city}, and their dates overlap yours.${MATCH_FOOTER}`,
    });
    await getFirestore().doc(`users/${uid}`).update({ notifyNewMatches: false });
    await logServerEvent('alert_sent', uid, { kind: 'new_match' });
  } catch (err) {
    logger.error('alertNewMatch failed', { uid, err: String(err) });
  }
}
