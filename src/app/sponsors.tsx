import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { OptionGroup } from '@/components/OptionGroup';
import { Screen } from '@/components/Screen';
import { TextField } from '@/components/TextField';
import { db } from '@/lib/firebase';
import { colors, radius, space, type } from '@/lib/theme';

// "Contact us" page for employers and career centers (Sprint 5). Open to everyone, signed in or
// not. Inquiries go to the sponsorInquiries collection, which only the team can read (console).

type Role = 'employer' | 'career_center' | 'other';
type Interns = 'under_10' | '10_50' | '50_200' | 'over_200' | 'not_sure';

const ROLES: { value: Role; label: string }[] = [
  { value: 'employer', label: 'Employer' },
  { value: 'career_center', label: 'Career center' },
  { value: 'other', label: 'Other' },
];

const INTERNS: { value: Interns; label: string }[] = [
  { value: 'under_10', label: 'Under 10' },
  { value: '10_50', label: '10–50' },
  { value: '50_200', label: '50–200' },
  { value: 'over_200', label: '200+' },
  { value: 'not_sure', label: 'Not sure' },
];

const POINTS: [string, string][] = [
  [
    'Your interns still have to find roommates',
    'About half of employers give interns a housing stipend and leave the search to them. Overlap fills that gap.',
  ],
  [
    'Matched by dates, not just city',
    'Interns see people whose start and end dates overlap theirs, so they don’t sign a lease with someone who leaves a month early.',
  ],
  [
    'Verified, without oversharing',
    'Everyone can verify with a work email or an offer letter. Matches see a company name and a badge, never an email address.',
  ],
  [
    'Works across companies',
    'Company group chats only include one employer. Overlap puts your interns in a pool with everyone else moving to the same city.',
  ],
];

export default function Sponsors() {
  const [name, setName] = useState('');
  const [organization, setOrganization] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<Role | null>(null);
  const [interns, setInterns] = useState<Interns | null>(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  async function onSend() {
    if (!name.trim() || !organization.trim() || !role) {
      setError('Add your name, organization, and role.');
      return;
    }
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim())) {
      setError('Enter a valid email address.');
      return;
    }
    setError(null);
    setBusy(true);
    try {
      await addDoc(collection(db, 'sponsorInquiries'), {
        name: name.trim().slice(0, 80),
        organization: organization.trim().slice(0, 100),
        email: email.trim().slice(0, 120),
        role,
        ...(interns ? { interns } : {}),
        ...(message.trim() ? { message: message.trim().slice(0, 1000) } : {}),
        createdAt: serverTimestamp(),
      });
      setSent(true);
    } catch {
      setError('Couldn’t send. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen
      back={{ label: 'Back', onPress: () => router.back() }}
      footer={!sent && <Button title="Send" onPress={onSend} loading={busy} />}>
      <Text style={type.h1}>For employers and career centers</Text>
      <Text style={[type.body, styles.intro]}>
        Overlap helps interns and new grads find roommates whose dates overlap theirs. We’re a
        student project (Georgia Tech CS 4261) and want to hear whether this would help your
        incoming class.
      </Text>

      {POINTS.map(([title, body]) => (
        <View key={title} style={styles.point}>
          <Text style={type.h2}>{title}</Text>
          <Text style={type.body}>{body}</Text>
        </View>
      ))}

      <Text style={[type.h2, styles.formTitle]}>Contact us</Text>
      {sent ? (
        <View style={styles.sent}>
          <Text style={type.h2}>Thanks, we got it</Text>
          <Text style={type.body}>Someone on the Overlap team will email you back.</Text>
        </View>
      ) : (
        <>
          <TextField label="Your name" value={name} onChangeText={setName} />
          <TextField label="Organization" value={organization} onChangeText={setOrganization} />
          <TextField
            label="Email"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            keyboardType="email-address"
            autoComplete="email"
          />
          <OptionGroup label="You are" options={ROLES} value={role} onChange={setRole} />
          <OptionGroup
            label="Interns or new grads you relocate each year (optional)"
            options={INTERNS}
            value={interns}
            onChange={setInterns}
          />
          <TextField
            label="Anything else? (optional)"
            value={message}
            onChangeText={(t) => setMessage(t.slice(0, 1000))}
            multiline
            placeholder="How you handle intern housing today, what you’d want from a tool like this…"
          />
          {error && <Text style={type.error}>{error}</Text>}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  intro: { marginTop: space.sm, marginBottom: space.lg },
  point: { marginBottom: space.md, gap: space.xs },
  formTitle: { marginTop: space.md, marginBottom: space.sm },
  sent: {
    backgroundColor: colors.card,
    borderRadius: radius,
    padding: space.md,
    gap: space.sm,
  },
});
