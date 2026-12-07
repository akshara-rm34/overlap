import Feather from '@expo/vector-icons/Feather';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Screen } from '@/components/Screen';
import { getTeamStats, share, type TeamStats } from '@/lib/team';
import { colors, fonts, radius, space, type } from '@/lib/theme';
import { verifyErrorMessage } from '@/lib/verification';

// What a team account sees instead of the matches list. Same backend as the app, different job:
// running the test and the business, not finding a roommate.

function Tile({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <View style={styles.tile}>
      <Text style={type.small}>{label}</Text>
      <Text style={styles.tileValue}>{value}</Text>
      {note ? <Text style={type.small}>{note}</Text> : null}
    </View>
  );
}

function NavRow({
  icon,
  title,
  detail,
  href,
}: {
  icon: React.ComponentProps<typeof Feather>['name'];
  title: string;
  detail: string;
  href: '/admin' | '/admin/inquiries' | '/admin/stats';
}) {
  return (
    <Pressable
      onPress={() => router.push(href)}
      accessibilityRole="link"
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
      <Feather name={icon} size={18} color={colors.text} />
      <View style={styles.rowText}>
        <Text style={type.h2}>{title}</Text>
        <Text style={type.small}>{detail}</Text>
      </View>
      <Feather name="chevron-right" size={18} color={colors.muted} />
    </Pressable>
  );
}

export function TeamHome() {
  const [stats, setStats] = useState<TeamStats | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Reload whenever the dashboard comes back into view (e.g. after reviewing a letter).
  useFocusEffect(
    useCallback(() => {
      getTeamStats()
        .then((s) => {
          setStats(s);
          setError(null);
        })
        .catch((err) => setError(verifyErrorMessage(err)));
    }, []),
  );

  const all = stats?.groups.all;
  return (
    <Screen
      wide
      headerRight={
        <Pressable
          onPress={() => router.push('/profile')}
          hitSlop={8}
          accessibilityLabel="My profile">
          <Feather name="user" size={20} color={colors.text} />
        </Pressable>
      }>
      <Text style={type.h1}>Team dashboard</Text>
      <Text style={[type.body, styles.sub]}>
        Team accounts skip setup and never appear in anyone’s matches. Numbers leave out team
        accounts{stats ? ` and count from ${stats.since}` : ''}.
      </Text>

      {error ? <Text style={[type.error, styles.sub]}>{error}</Text> : null}

      <View style={styles.tiles}>
        <Tile label="Sign-ups" value={all ? String(all.signups) : '…'} />
        <Tile
          label="Verified"
          value={all ? share(all.verified, false) : '…'}
          note={all ? `${all.verified.n} of ${all.verified.d}` : undefined}
        />
        <Tile
          label="Started a conversation"
          value={all ? share(all.firstMessage, false) : '…'}
          note={all ? `${all.firstMessage.n} of ${all.firstMessage.d}` : undefined}
        />
        <Tile
          label="Letters waiting"
          value={stats ? String(stats.letters.pending) : '…'}
          note={stats ? `${stats.letters.reviewed} reviewed` : undefined}
        />
      </View>

      <NavRow
        icon="file-text"
        title="Offer letters"
        detail={
          stats
            ? stats.letters.pending === 0
              ? 'Nothing waiting for review'
              : `${stats.letters.pending} waiting for review`
            : 'Review uploaded letters'
        }
        href="/admin"
      />
      <NavRow
        icon="briefcase"
        title="Employer inquiries"
        detail={
          stats
            ? `${stats.inquiries} from the employers and career centers page`
            : 'Messages from the employers and career centers page'
        }
        href="/admin/inquiries"
      />
      <NavRow
        icon="bar-chart-2"
        title="Test results"
        detail="Required vs. optional verification, conversations, and match ratings"
        href="/admin/stats"
      />

      <Text style={[type.small, styles.footnote]}>
        To try the app as a tester would, sign in with a separate account.
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  sub: { marginTop: space.xs, marginBottom: space.lg },
  tiles: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: space.sm,
    marginBottom: space.lg,
  },
  tile: {
    flexGrow: 1,
    flexBasis: 150,
    backgroundColor: colors.card,
    borderRadius: radius,
    padding: space.md,
    gap: 2,
  },
  tileValue: { fontFamily: fonts.semibold, fontSize: 24, color: colors.text },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    borderWidth: 1,
    borderColor: colors.divider,
    borderRadius: radius,
    padding: space.md,
    marginBottom: space.sm,
  },
  pressed: { backgroundColor: colors.card },
  rowText: { flex: 1, gap: 2 },
  footnote: { marginTop: space.md },
});
