import Feather from '@expo/vector-icons/Feather';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { VerifiedPill } from '@/components/VerifiedPill';
import { signOut } from '@/lib/auth';
import { QUESTIONS, answerSummary } from '@/lib/checklist';
import { formatDate } from '@/lib/dates';
import { logEvent } from '@/lib/events';
import { housingSummary, setProfileFlags, useProfile } from '@/lib/profile';
import { useIsAdmin } from '@/lib/team';
import { colors, fonts, radius, space, type } from '@/lib/theme';
import { listOfferLetters } from '@/lib/verification';

const deletedDate = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
});

function money(n: number) {
  return `$${n.toLocaleString('en-US')}`;
}

function Section({
  title,
  onEdit,
  children,
}: {
  title: string;
  onEdit: () => void;
  children: React.ReactNode;
}) {
  return (
    <View style={styles.section}>
      <View style={styles.sectionHead}>
        <Text style={type.h2}>{title}</Text>
        <Pressable onPress={onEdit} hitSlop={8}>
          <Text style={type.link}>Edit</Text>
        </Pressable>
      </View>
      {children}
    </View>
  );
}

function Toggle({
  label,
  note,
  on,
  onChange,
}: {
  label: string;
  note: string;
  on: boolean;
  onChange: (on: boolean) => void;
}) {
  return (
    <Pressable
      onPress={() => onChange(!on)}
      style={styles.toggle}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: on }}>
      <Feather name={on ? 'check-square' : 'square'} size={20} color={colors.text} />
      <View style={styles.toggleText}>
        <Text style={type.body}>{label}</Text>
        <Text style={type.small}>{note}</Text>
      </View>
    </Pressable>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue}>{value}</Text>
    </View>
  );
}

export default function MyProfile() {
  const { profile, offerLetterStatus, offerLetterDeletedAt } = useProfile();
  const isAdmin = useIsAdmin();
  // Only team admins get a list back; for everyone else this fails and the link stays hidden.
  const [pendingLetters, setPendingLetters] = useState<number | null>(null);
  useEffect(() => {
    listOfferLetters()
      .then((l) => setPendingLetters(l.length))
      .catch(() => {});
  }, []);

  if (!profile) return null;
  const hasStay = profile.city && profile.startDate && profile.endDate;

  return (
    <Screen back={{ label: 'Home', onPress: () => router.back() }}>
      <Text style={type.h1}>{profile.displayName}</Text>
      <View style={styles.status}>
        {isAdmin ? (
          <Text style={type.body}>Team account</Text>
        ) : profile.verified ? (
          <>
            <VerifiedPill method={profile.verificationMethod} />
            {profile.company && <Text style={type.body}>{profile.company}</Text>}
          </>
        ) : offerLetterStatus === 'pending' ? (
          <Text style={type.body}>Offer letter pending review</Text>
        ) : (
          <>
            <VerifiedPill method={null} />
            <Pressable onPress={() => router.push('/verify')}>
              <Text style={type.link}>Get verified</Text>
            </Pressable>
          </>
        )}
      </View>

      {offerLetterDeletedAt && offerLetterStatus !== 'pending' && (
        <Text style={[type.small, styles.deleted]}>
          Your offer letter was deleted on {deletedDate.format(offerLetterDeletedAt.toDate())},
          after the team reviewed it.{profile.verified ? ' We only kept your company name.' : ''}
        </Text>
      )}

      <Section
        title="Your stay"
        onEdit={() => router.push({ pathname: '/stay', params: { edit: '1' } })}>
        {hasStay ? (
          <View style={styles.table}>
            <Row label="City" value={profile.city!} />
            <Row
              label="Dates"
              value={`${formatDate(profile.startDate!)} – ${formatDate(profile.endDate!, true)}`}
            />
            <Row
              label="Budget"
              value={`${money(profile.budgetMin!)}–${money(profile.budgetMax!)}/mo`}
            />
            <Row label="Housing" value={housingSummary(profile.housingStatus) ?? 'Not set'} />
          </View>
        ) : (
          <Text style={type.body}>Not set yet.</Text>
        )}
        {!!profile.bio && <Text style={[type.body, styles.bio]}>{profile.bio}</Text>}
      </Section>

      <Section
        title="Compatibility checklist"
        onEdit={() => router.push({ pathname: '/checklist', params: { edit: '1' } })}>
        {profile.checklist ? (
          <View style={styles.table}>
            {QUESTIONS.map((q) => (
              <Row
                key={q.key}
                label={q.title}
                value={answerSummary(q.key, profile.checklist![q.key] as never)}
              />
            ))}
          </View>
        ) : (
          <Text style={type.body}>Not filled out yet. Matches see this on your profile.</Text>
        )}
      </Section>

      <View style={styles.section}>
        <Text style={[type.h2, styles.settingsTitle]}>Settings</Text>
        <Toggle
          label="Email me when someone messages me"
          note="At most one email per conversation every few hours. Never includes the message."
          on={profile.emailAlerts !== false}
          onChange={(on) => {
            logEvent('email_alerts_set', { emailAlerts: on });
            setProfileFlags({ emailAlerts: on }).catch(() => {});
          }}
        />
        <Toggle
          label="I’ve found housing"
          note="Hides your profile from matches and stops new people from messaging you. Existing chats keep working."
          on={profile.foundHousing === true}
          onChange={(on) => {
            logEvent('found_housing_set', { foundHousing: on });
            setProfileFlags({ foundHousing: on }).catch(() => {});
          }}
        />
      </View>

      {pendingLetters !== null && (
        <Pressable onPress={() => router.push('/admin')} style={styles.footLink}>
          <Text style={type.link}>Review offer letters ({pendingLetters})</Text>
        </Pressable>
      )}
      <Pressable onPress={() => router.push('/what-we-log')} style={styles.footLink}>
        <Text style={type.link}>What we log</Text>
      </Pressable>

      <Button title="Sign out" variant="secondary" onPress={() => signOut()} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  status: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    marginTop: space.sm,
    marginBottom: space.lg,
  },
  section: { marginBottom: space.lg },
  sectionHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: space.sm,
  },
  table: { borderWidth: 1, borderColor: colors.divider, borderRadius: radius },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
  },
  rowLabel: { fontFamily: fonts.regular, fontSize: 13, color: colors.muted },
  rowValue: {
    fontFamily: fonts.medium,
    fontSize: 13,
    color: colors.text,
    flexShrink: 1,
    textAlign: 'right',
  },
  bio: { marginTop: space.sm },
  settingsTitle: { marginBottom: space.sm },
  toggle: { flexDirection: 'row', gap: space.sm, paddingVertical: space.sm },
  toggleText: { flex: 1, gap: 2 },
  deleted: { marginTop: -space.sm, marginBottom: space.lg },
  footLink: { marginBottom: space.md },
});
