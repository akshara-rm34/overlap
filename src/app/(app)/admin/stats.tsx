import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { Screen } from '@/components/Screen';
import { getTeamStats, share, teamBack, type TeamStats } from '@/lib/team';
import { colors, fonts, radius, space, type } from '@/lib/theme';
import { verifyErrorMessage } from '@/lib/verification';

// Team-only. The headline Sprint 5 numbers, so we don't have to run scripts/funnel.ts to check
// on the test. The script still has the full breakdown.

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <Text style={[type.h2, styles.sectionTitle]}>{title}</Text>
      {children}
    </View>
  );
}

function Row({ label, cells, header }: { label: string; cells: string[]; header?: boolean }) {
  const cell = header ? styles.headCell : styles.cell;
  return (
    <View style={[styles.row, header && styles.headRow]}>
      <Text style={[cell, styles.label]}>{label}</Text>
      {cells.map((c, i) => (
        <Text key={i} style={[cell, styles.value]}>
          {c}
        </Text>
      ))}
    </View>
  );
}

export default function Stats() {
  const [stats, setStats] = useState<TeamStats | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getTeamStats()
      .then(setStats)
      .catch((err) => setError(verifyErrorMessage(err)));
  }, []);

  if (error || !stats) {
    return (
      <Screen back={teamBack}>
        <Text style={type.h1}>Test results</Text>
        {error ? (
          <Text style={[type.error, styles.intro]}>{error}</Text>
        ) : (
          <ActivityIndicator color={colors.muted} />
        )}
      </Screen>
    );
  }

  const { required: r, optional: o, all: a } = stats.groups;
  const rated = stats.ratings.yes + stats.ratings.not_sure + stats.ratings.no;
  const c = stats.conversations;

  return (
    <Screen back={teamBack} wide>
      <Text style={type.h1}>Test results</Text>
      <Text style={[type.body, styles.intro]}>
        Since {stats.since}, team accounts left out ({stats.events} events). Percentages are of
        sign-ups in each group. The full breakdown is in scripts/funnel.ts.
      </Text>

      <Section title="Required vs. optional verification">
        <Row header label="" cells={['Required', 'Optional', 'All']} />
        <Row label="Sign-ups" cells={[r, o, a].map((g) => String(g.signups))} />
        <Row label="Finished verifying" cells={[r, o, a].map((g) => share(g.verified))} />
        <Row label="Started a conversation" cells={[r, o, a].map((g) => share(g.firstMessage))} />
        <Text style={[type.small, styles.note]}>
          Target: at least 80% of the required group verifies. The optional group isn’t asked to, so
          compare it on conversations instead.
        </Text>
      </Section>

      <Section title="Conversations">
        <Row label="Conversations started" cells={[String(c.started)]} />
        <Row label="Got a reply" cells={[share(c.replied)]} />
        <Row label="Two-way (both sent 2+)" cells={[share(c.twoWay)]} />
        <Row
          label={'"Good match?" answers'}
          cells={[
            rated
              ? `${stats.ratings.yes} yes · ${stats.ratings.not_sure} not sure · ${stats.ratings.no} no`
              : 'None yet',
          ]}
        />
      </Section>

      <Section title="Offer letters">
        <Row label="Waiting for review" cells={[String(stats.letters.pending)]} />
        <Row
          label="Reviewed"
          cells={[`${stats.letters.reviewed} (${stats.letters.approved} approved)`]}
        />
        <Row
          label="Median hands-on review"
          cells={[
            stats.letters.medianHandsOnMinutes === null
              ? '—'
              : `${stats.letters.medianHandsOnMinutes} min`,
          ]}
        />
      </Section>

      <Section title="Matches, alerts, and housing">
        <Row
          label="Saw zero matches at least once"
          cells={[share(stats.matches.zeroMatchPeople)]}
        />
        <Row
          label="Asked to be emailed about a new match"
          cells={[String(stats.alerts.newMatchSignups)]}
        />
        <Row label="Message emails sent" cells={[String(stats.alerts.messageEmails)]} />
        <Row label={'Marked "Found housing"'} cells={[String(stats.foundHousing)]} />
        <Row label="Employer inquiries" cells={[String(stats.inquiries)]} />
      </Section>
    </Screen>
  );
}

const styles = StyleSheet.create({
  intro: { marginTop: space.sm, marginBottom: space.lg },
  section: {
    borderWidth: 1,
    borderColor: colors.divider,
    borderRadius: radius,
    padding: space.md,
    marginBottom: space.md,
  },
  sectionTitle: { marginBottom: space.sm },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingVertical: space.sm,
    borderTopWidth: 1,
    borderTopColor: colors.divider,
  },
  headRow: { borderTopWidth: 0, paddingTop: 0 },
  cell: { fontFamily: fonts.regular, fontSize: 13, color: colors.text },
  headCell: { fontFamily: fonts.medium, fontSize: 12, color: colors.muted },
  label: { flex: 1.4 },
  value: { flex: 1, textAlign: 'right' },
  note: { marginTop: space.sm },
});
