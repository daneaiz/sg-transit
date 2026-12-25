import { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { BADGES, type Badge } from '@transport/shared';
import { usePalette } from '../hooks/usePalette';
import { useQuest } from '../hooks/useQuest';
import { stickerCount } from '../lib/badges';
import { BadgeDrawer, BadgeGrid } from './trip/BadgeGrid';
import { Note } from './ui/Note';
import { Text } from './ui/Text';

/** The sticker book: every badge, as the rider calls them, stickers. A tap on one shows its levels. */
export function BadgesPanel({ first }: { /** The id of a badge to open at once. */ first?: string }) {
  const p = usePalette();
  const { ready, collection: c } = useQuest();
  const [open, setOpen] = useState<Badge | null>(() => BADGES.find((b) => b.id === first) ?? null);
  const close = useCallback(() => setOpen(null), []);
  // Empty outlines before the saved collection has loaded would look like it was lost.
  if (!ready) return <Note text="Loading your stickers…" />;

  const { held, all } = stickerCount(c);
  return (
    <ScrollView contentContainerStyle={styles.page}>
      <View style={styles.top}>
        <Text accessibilityRole="header" style={[styles.title, { color: p.ink }]}>Stickers</Text>
        <Text style={[styles.count, { color: p.mute }]}>
          <Text style={{ color: p.ink, fontWeight: '700' }}>{held}</Text> of {all} collected
        </Text>
      </View>
      <BadgeGrid collection={c} onOpen={setOpen} />
      {open ? <BadgeDrawer badge={open} collection={c} onClose={close} /> : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { paddingHorizontal: 20, paddingBottom: 28 },
  top: {
    marginBottom: 20, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between',
    columnGap: 12,
  },
  title: { fontSize: 32, lineHeight: 38, fontWeight: '700' },
  count: { fontSize: 17 },
});
