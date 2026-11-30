import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { TextField } from '@/components/TextField';
import { signOut } from '@/lib/auth';
import { SKIP_REASONS, logEvent, type SkipReason } from '@/lib/events';
import { useProfile } from '@/lib/profile';
import { colors, radius, space, type } from '@/lib/theme';
import { sendVerificationCode, verifyErrorMessage } from '@/lib/verification';

export default function VerifyEmail() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const { skipVerify, offerLetterStatus, variant } = useProfile();
  // Optional group: verify is opened from the app, so "skip" just goes back.
  const optional = variant === 'optional';
  // Skipping first asks one optional question: what's stopping them from verifying.
  const [askReason, setAskReason] = useState(false);

  function onSkip(reason: SkipReason) {
    logEvent('verify_reason', { reason, variant });
    if (optional) {
      router.back();
      return;
    }
    logEvent('verify_skipped', {});
    skipVerify();
    router.replace('/');
  }

  async function onSubmit() {
    const workEmail = email.trim().toLowerCase();
    setError(null);
    setBusy(true);
    try {
      const devCode = await sendVerificationCode(workEmail);
      logEvent('verify_started', { method: 'work_email' });
      router.push({ pathname: '/verify/code', params: { email: workEmail, devCode } });
    } catch (err) {
      setError(verifyErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen
      headerRight={
        <Pressable onPress={() => signOut()} hitSlop={8}>
          <Text style={type.small}>Sign out</Text>
        </Pressable>
      }
      footer={
        <>
          <Button
            title="Send verification code"
            onPress={onSubmit}
            loading={busy}
            disabled={!email.trim()}
          />
          <Pressable onPress={() => setAskReason(true)} style={styles.skip}>
            <Text style={type.link}>{optional ? 'Not now' : 'Browse matches first'}</Text>
            <Text style={[type.small, styles.skipNote]}>
              {optional
                ? 'You can keep using Overlap. Your profile shows Not verified until you do this.'
                : 'You can see who matches your dates, but you’ll need to verify to open full profiles and send messages.'}
            </Text>
          </Pressable>
        </>
      }>
      <Text style={type.h1}>{optional ? 'Get a verified badge' : 'Verify your work email'}</Text>
      <Text style={[type.body, styles.intro]}>
        Confirm that you’re relocating for a real internship or job before connecting with
        roommates. Your profile shows your company name, never your email.
      </Text>
      {offerLetterStatus === 'rejected' && (
        <Text style={[type.error, styles.error]}>
          We couldn’t approve your offer letter, and we’ve deleted it. Try your work email, or
          upload a clearer copy.
        </Text>
      )}
      <TextField
        label="Work email"
        value={email}
        onChangeText={setEmail}
        placeholder="you@company.com"
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
      />
      {error && <Text style={[type.error, styles.error]}>{error}</Text>}
      <View style={styles.links}>
        <Pressable onPress={() => router.push('/verify/offer-letter')} hitSlop={6}>
          <Text style={type.link}>I don’t have a work email yet</Text>
        </Pressable>
      </View>
      {askReason && (
        <View style={styles.reasonBox}>
          <Text style={type.h2}>What’s stopping you from verifying?</Text>
          <Text style={type.small}>Optional. It helps us fix what gets in the way.</Text>
          {SKIP_REASONS.map((r) => (
            <Pressable key={r.value} onPress={() => onSkip(r.value)} style={styles.reason}>
              <Text style={type.body}>{r.label}</Text>
            </Pressable>
          ))}
          <Pressable onPress={() => onSkip('no_answer')} hitSlop={6}>
            <Text style={type.link}>Skip this question</Text>
          </Pressable>
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  intro: { marginTop: space.sm, marginBottom: space.lg },
  error: { marginBottom: space.sm },
  links: { alignItems: 'flex-start' },
  skip: { alignItems: 'center', paddingTop: space.md, paddingBottom: space.sm, gap: space.xs },
  skipNote: { textAlign: 'center' },
  reasonBox: {
    marginTop: space.lg,
    padding: space.md,
    gap: space.sm,
    borderRadius: radius,
    borderWidth: 1,
    borderColor: colors.blueBorder,
    backgroundColor: colors.blueBg,
  },
  reason: {
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: radius,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.bg,
  },
});
