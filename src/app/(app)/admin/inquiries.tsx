import { useEffect, useState } from 'react';
import { ActivityIndicator, Linking, StyleSheet, Text, View } from 'react-native';

import { Screen } from '@/components/Screen';
import {
  INQUIRY_INTERNS,
  INQUIRY_ROLES,
  listSponsorInquiries,
  teamBack,
  type Inquiry,
} from '@/lib/team';
import { colors, radius, space, type } from '@/lib/theme';
import { verifyErrorMessage } from '@/lib/verification';

// Team-only. Messages sent from the employers and career centers page (/sponsors), newest first.
// The app can't read these directly; the server checks the admin list.

const when = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
});

function InquiryCard({ inquiry: q }: { inquiry: Inquiry }) {
  const kind = [INQUIRY_ROLES[q.role] ?? q.role, q.interns ? INQUIRY_INTERNS[q.interns] : null]
    .filter(Boolean)
    .join(' · ');
  return (
    <View style={styles.card}>
      <Text style={type.h2}>{q.organization}</Text>
      <Text style={type.small}>
        {kind}
        {q.createdAt ? ` · ${when.format(new Date(q.createdAt))}` : ''}
      </Text>
      <Text style={[type.text, styles.from]}>
        {q.name} ·{' '}
        <Text
          style={styles.email}
          accessibilityRole="link"
          onPress={() => Linking.openURL(`mailto:${q.email}`)}>
          {q.email}
        </Text>
      </Text>
      {q.message ? <Text style={[type.body, styles.message]}>{q.message}</Text> : null}
    </View>
  );
}

export default function Inquiries() {
  const [inquiries, setInquiries] = useState<Inquiry[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    listSponsorInquiries()
      .then(setInquiries)
      .catch((err) => setError(verifyErrorMessage(err)));
  }, []);

  const employers = inquiries?.filter((q) => q.role === 'employer').length ?? 0;
  const centers = inquiries?.filter((q) => q.role === 'career_center').length ?? 0;

  return (
    <Screen back={teamBack}>
      <Text style={type.h1}>Employer inquiries</Text>
      <Text style={[type.body, styles.intro]}>
        Sent from the employers and career centers page. Reply from your own email; tap an address
        to start one.
        {inquiries?.length
          ? ` ${inquiries.length} so far: ${employers} from employers, ${centers} from career centers.`
          : ''}
      </Text>
      {error ? (
        <Text style={type.error}>{error}</Text>
      ) : !inquiries ? (
        <ActivityIndicator color={colors.muted} />
      ) : inquiries.length === 0 ? (
        <Text style={type.body}>No inquiries yet.</Text>
      ) : (
        inquiries.map((q) => <InquiryCard key={q.id} inquiry={q} />)
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  intro: { marginTop: space.sm, marginBottom: space.lg },
  card: {
    borderWidth: 1,
    borderColor: colors.divider,
    borderRadius: radius,
    padding: space.md,
    marginBottom: space.md,
    gap: space.xs,
  },
  from: { marginTop: space.xs },
  email: { color: colors.blue, textDecorationLine: 'underline' },
  message: { marginTop: space.xs },
});
