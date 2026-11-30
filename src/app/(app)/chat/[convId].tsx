import Feather from '@expo/vector-icons/Feather';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import {
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Loading } from '@/components/Loading';
import { OverlapPill } from '@/components/OverlapPill';
import { COLUMN } from '@/components/Screen';
import { useAuth } from '@/lib/auth';
import { logEvent, type SuggestionUse } from '@/lib/events';
import { MESSAGE_MAX, otherUidIn, sendMessage, useConversation, type Message } from '@/lib/chat';
import { useMatch } from '@/lib/matches';
import { useProfile } from '@/lib/profile';
import { useMatchRating } from '@/lib/rating';
import { suggestedMessage } from '@/lib/suggestion';
import { colors, fonts, radius, space, type } from '@/lib/theme';
import { useUserProfile } from '@/lib/useUserProfile';

const time = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit' });

function Bubble({ msg, mine }: { msg: Message; mine: boolean }) {
  return (
    <View style={[styles.bubbleWrap, mine ? styles.mineWrap : styles.theirsWrap]}>
      <View style={[styles.bubble, mine ? styles.mine : styles.theirs]}>
        <Text style={[styles.bubbleText, mine && styles.mineText]}>{msg.text}</Text>
      </View>
      {msg.sentAt && (
        <Text style={[type.small, styles.time]}>{time.format(msg.sentAt.toDate())}</Text>
      )}
    </View>
  );
}

export default function Chat() {
  const { convId } = useLocalSearchParams<{ convId: string }>();
  const { user } = useAuth();
  const me = user!.uid;
  const otherUid = otherUidIn(convId, me);
  const other = useUserProfile(otherUid);
  const match = useMatch(otherUid);
  const { conv, messages } = useConversation(convId);
  const { profile: myProfile } = useProfile();
  const [text, setText] = useState('');
  // The suggestion the user tapped "Use this" on, to tell unedited from edited sends.
  const [usedSuggestion, setUsedSuggestion] = useState<string | null>(null);
  const suggestionLogged = useRef(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const listRef = useRef<FlatList<Message>>(null);
  const { rating, rate } = useMatchRating(convId, otherUid);

  useEffect(() => {
    if (messages?.length) setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 50);
  }, [messages?.length]);

  // Offer a suggested first message only to whoever starts the conversation.
  const suggestion =
    messages && messages.length === 0 && !conv && match ? suggestedMessage(myProfile, match) : null;

  useEffect(() => {
    if (!suggestion || suggestionLogged.current) return;
    suggestionLogged.current = true;
    logEvent('suggestion_shown', { convId, otherUid });
  }, [suggestion, convId, otherUid]);

  if (conv === undefined || messages === null || other === undefined || match === undefined) {
    return <Loading />;
  }

  // A new conversation needs a match. Existing ones keep working even if dates change later.
  const canStart = !!conv || !!match;
  const overlapType = conv?.overlapType ?? match?.overlapType;

  async function onSend() {
    if (!text.trim() || sending) return;
    setError(null);
    setSending(true);
    const draft = text;
    const suggestionUse: SuggestionUse = !usedSuggestion
      ? 'none'
      : draft.trim() === usedSuggestion.trim()
        ? 'unedited'
        : 'edited';
    const mineBefore = messages!.filter((x) => x.senderId === me).length;
    const theirsBefore = messages!.length - mineBefore;
    setText('');
    try {
      await sendMessage({
        convId,
        me,
        text: draft,
        newConversation: conv ? undefined : { overlapType: match!.overlapType },
      });
      logEvent('message_sent', {
        convId,
        otherUid,
        overlapType: overlapType ?? null,
        isFirstInConversation: !conv,
        messageCount: mineBefore + 1,
        isReply: mineBefore === 0 && theirsBefore > 0,
        suggestion: suggestionUse,
      });
      setUsedSuggestion(null);
    } catch {
      setText(draft);
      setError('Message didn’t send. Try again.');
    } finally {
      setSending(false);
    }
  }

  const name = other?.displayName ?? 'Unknown';

  // Ask "good match?" once both people have sent at least two messages (a two-way conversation).
  const mineCount = messages.filter((m) => m.senderId === me).length;
  const twoWay = mineCount >= 2 && messages.length - mineCount >= 2;
  const askRating = twoWay && rating === null;

  // The chat stays open when the match goes away, so say why it's not on their list anymore.
  let notice: string | null = null;
  if (conv && other?.foundHousing) {
    notice = `${name} has found housing. You can still message each other here.`;
  } else if (conv && match === null) {
    notice = `Your dates don’t overlap with ${name}’s anymore, so they’re off your matches. You can still message each other here.`;
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <View style={styles.column}>
        <View style={styles.header}>
          <Pressable onPress={() => router.back()} hitSlop={10}>
            <Feather name="chevron-left" size={22} color={colors.text} />
          </Pressable>
          <Pressable
            style={styles.headerText}
            onPress={() => router.push({ pathname: '/person/[uid]', params: { uid: otherUid } })}>
            <Text style={styles.headerName} numberOfLines={1}>
              {name}
            </Text>
            {other?.company && <Text style={type.small}>{other.company}</Text>}
          </Pressable>
          {overlapType && <OverlapPill type={overlapType} />}
        </View>

        {notice && (
          <View style={styles.notice}>
            <Feather name="info" size={14} color={colors.muted} />
            <Text style={[type.small, styles.noticeText]}>{notice}</Text>
          </View>
        )}

        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <FlatList
            ref={listRef}
            data={messages}
            keyExtractor={(m) => m.id}
            renderItem={({ item }) => <Bubble msg={item} mine={item.senderId === me} />}
            contentContainerStyle={styles.list}
            ListEmptyComponent={
              <Text style={[type.body, styles.empty]}>
                {canStart
                  ? `Say hi to ${name}. Mention your dates or ask about their checklist answers.`
                  : `You can only message people you match with.`}
              </Text>
            }
          />
          {error && <Text style={[type.error, styles.error]}>{error}</Text>}
          {askRating && (
            <View style={styles.rating}>
              <Text style={styles.ratingTitle}>Does {name} seem like a good roommate match?</Text>
              <View style={styles.ratingRow}>
                {(
                  [
                    ['yes', 'Yes'],
                    ['not_sure', 'Not sure'],
                    ['no', 'No'],
                  ] as const
                ).map(([value, label]) => (
                  <Pressable key={value} onPress={() => rate(value)} style={styles.ratingButton}>
                    <Text style={styles.ratingLabel}>{label}</Text>
                  </Pressable>
                ))}
              </View>
              <Text style={type.small}>Only the Overlap team sees this. {name} won’t.</Text>
            </View>
          )}
          {suggestion && !text && (
            <View style={styles.suggestion}>
              <Text style={type.small}>Suggested first message</Text>
              <Text style={styles.suggestionText}>{suggestion}</Text>
              <Pressable
                onPress={() => {
                  setText(suggestion);
                  setUsedSuggestion(suggestion);
                }}
                hitSlop={6}>
                <Text style={type.link}>Use this</Text>
              </Pressable>
            </View>
          )}
          {canStart && (
            <View style={styles.composer}>
              <TextInput
                value={text}
                onChangeText={(t) => setText(t.slice(0, MESSAGE_MAX))}
                placeholder="Message"
                placeholderTextColor={colors.faint}
                multiline
                style={styles.input}
              />
              <Pressable
                onPress={onSend}
                disabled={!text.trim() || sending}
                accessibilityLabel="Send"
                style={[styles.send, (!text.trim() || sending) && styles.sendOff]}>
                <Feather name="arrow-up" size={18} color={colors.primaryText} />
              </Pressable>
            </View>
          )}
        </KeyboardAvoidingView>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  // Centered column in a laptop browser, full width on a phone.
  column: { flex: 1, width: '100%', maxWidth: COLUMN, alignSelf: 'center' },
  flex: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.divider,
  },
  headerText: { flex: 1 },
  notice: {
    flexDirection: 'row',
    gap: space.sm,
    alignItems: 'flex-start',
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: colors.card,
  },
  noticeText: { flex: 1 },
  headerName: { fontFamily: fonts.semibold, fontSize: 16, color: colors.text },
  list: { padding: 16, flexGrow: 1 },
  empty: { textAlign: 'center', marginTop: space.xl, paddingHorizontal: space.md },
  bubbleWrap: { marginBottom: 10, maxWidth: '80%' },
  mineWrap: { alignSelf: 'flex-end', alignItems: 'flex-end' },
  theirsWrap: { alignSelf: 'flex-start', alignItems: 'flex-start' },
  bubble: { borderRadius: 16, paddingHorizontal: 14, paddingVertical: 9 },
  mine: { backgroundColor: colors.primary, borderBottomRightRadius: 4 },
  theirs: { backgroundColor: colors.card, borderBottomLeftRadius: 4 },
  bubbleText: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 20, color: colors.text },
  mineText: { color: colors.primaryText },
  time: { marginTop: 3, fontSize: 11 },
  error: { paddingHorizontal: 16, paddingBottom: space.xs },
  suggestion: {
    marginHorizontal: 12,
    marginBottom: 8,
    padding: 12,
    borderRadius: radius,
    backgroundColor: colors.card,
    gap: 6,
  },
  rating: {
    marginHorizontal: 12,
    marginBottom: 8,
    padding: 12,
    borderRadius: radius,
    backgroundColor: colors.blueBg,
    borderWidth: 1,
    borderColor: colors.blueBorder,
    gap: 8,
  },
  ratingTitle: { fontFamily: fonts.medium, fontSize: 14, color: colors.text },
  ratingRow: { flexDirection: 'row', gap: space.sm },
  ratingButton: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 8,
    borderRadius: radius,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.bg,
  },
  ratingLabel: { fontFamily: fonts.medium, fontSize: 14, color: colors.text },
  suggestionText: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 20, color: colors.text },
  composer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: space.sm,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: colors.divider,
  },
  input: {
    flex: 1,
    maxHeight: 120,
    minHeight: 40,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius * 2,
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 10,
    fontFamily: fonts.regular,
    fontSize: 15,
    color: colors.text,
  },
  send: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendOff: { opacity: 0.4 },
});
