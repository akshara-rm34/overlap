import Feather from '@expo/vector-icons/Feather';
import * as DocumentPicker from 'expo-document-picker';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { logEvent } from '@/lib/events';
import { colors, fonts, radius, space, type } from '@/lib/theme';
import { MAX_OFFER_LETTER_BYTES, uploadOfferLetter } from '@/lib/verification';

type Picked = { uri: string; name: string; mimeType: string };

// What the reviewer needs to see on the page. Anything else can be covered.
const NEEDED = ['Your name', 'Company', 'Role', 'City', 'Start and end dates'];

export default function OfferLetter() {
  const [file, setFile] = useState<Picked | null>(null);
  const [covered, setCovered] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onPick() {
    setError(null);
    const res = await DocumentPicker.getDocumentAsync({
      type: ['application/pdf', 'image/*'],
      copyToCacheDirectory: true,
    });
    if (res.canceled) return;
    const asset = res.assets[0];
    if (asset.size && asset.size > MAX_OFFER_LETTER_BYTES) {
      setError('That file is over 10 MB. Try a smaller PDF or a photo.');
      return;
    }
    setFile({ uri: asset.uri, name: asset.name, mimeType: asset.mimeType ?? 'application/pdf' });
  }

  async function onUpload() {
    if (!file || !covered) return;
    setError(null);
    setBusy(true);
    try {
      await uploadOfferLetter(file);
      logEvent('verify_started', { method: 'offer_letter' });
      // The layout moves on once the status shows pending.
    } catch {
      setError('Upload failed. Please try again.');
      setBusy(false);
    }
  }

  return (
    <Screen
      back={{ label: 'Back', onPress: () => router.back() }}
      footer={
        <Button
          title="Upload for review"
          onPress={onUpload}
          loading={busy}
          disabled={!file || !covered}
        />
      }>
      <Text style={type.h1}>Upload your offer letter</Text>
      <Text style={[type.body, styles.intro]}>
        No work email yet? Upload one page of your offer letter (PDF or photo). Someone on the
        Overlap team checks it by hand, usually within a day. We delete it after review and only
        keep your company name.
      </Text>

      <View style={styles.tips}>
        <Text style={type.h2}>Only upload one page</Text>
        <Text style={type.body}>We only need to see:</Text>
        {NEEDED.map((n) => (
          <Text key={n} style={type.body}>
            • {n}
          </Text>
        ))}
        <Text style={type.body}>
          Cover or black out your pay, home address, and anything else before you upload.
        </Text>
      </View>

      <Pressable onPress={onPick} style={styles.drop}>
        <Feather name={file ? 'file-text' : 'upload'} size={20} color={colors.text} />
        <Text style={styles.dropText} numberOfLines={1}>
          {file ? file.name : 'Choose a PDF or photo'}
        </Text>
        {file && <Text style={type.small}>Tap to change</Text>}
      </Pressable>

      <Pressable
        onPress={() => setCovered((c) => !c)}
        style={styles.check}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: covered }}>
        <Feather name={covered ? 'check-square' : 'square'} size={20} color={colors.text} />
        <Text style={[type.body, styles.checkText]}>
          It’s one page, and my pay and address are covered
        </Text>
      </Pressable>
      {error && <Text style={[type.error, styles.error]}>{error}</Text>}
    </Screen>
  );
}

const styles = StyleSheet.create({
  intro: { marginTop: space.sm, marginBottom: space.lg },
  tips: {
    backgroundColor: colors.card,
    borderRadius: radius,
    padding: space.md,
    gap: space.xs,
    marginBottom: space.md,
  },
  drop: {
    borderWidth: 1,
    borderColor: colors.border,
    borderStyle: 'dashed',
    borderRadius: radius,
    paddingVertical: space.xl,
    paddingHorizontal: space.md,
    alignItems: 'center',
    gap: space.sm,
  },
  dropText: { fontFamily: fonts.medium, fontSize: 14, color: colors.text },
  check: { flexDirection: 'row', alignItems: 'center', gap: space.sm, marginTop: space.md },
  checkText: { flex: 1 },
  error: { marginTop: space.sm },
});
