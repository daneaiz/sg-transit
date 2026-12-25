import { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { BADGES, badgeLevel, type Badge } from '@transport/shared';
import { usePalette } from '../hooks/usePalette';
import { useQuest } from '../hooks/useQuest';
import { closest, stickerCount, todo } from '../lib/badges';
import { BadgeDrawer, BadgeGrid } from './trip/BadgeGrid';
import { Sticker } from './trip/Sticker';
import { Note } from './ui/Note';
import { Press } from './ui/Press';
import { Text } from './ui/Text';

/** The sticker book: the badges closest to being earned, then all of them. A tap on one shows its levels. */
export function BadgesPanel({ first }: { /** The id of a badge to open at once. */ first?: string }) {
  const p = usePalette();
  const { ready, collection: c } = useQuest();
  const [open, setOpen] = useState<Badge | null>(() => BADGES.find((b) => b.id === first) ?? null);
  const close = useCallback(() => setOpen(null), []);
  // Empty outlines before the saved collection has loaded would look like it was lost.
  if (!ready) return <Note text="Loading your badges…" />;

  const { held, all } = stickerCount(c);
  const { started, badges: near } = closest(c);
  return (
    <ScrollView contentContainerStyle={styles.page}>
      <View style={styles.top}>
        <Text accessibilityRole="header" style={[styles.title, { color: p.ink }]}>Badges</Text>
        <Text style={[styles.count, { color: p.mute }]}>
          <Text style={{ color: p.ink, fontWeight: '700' }}>{held}</Text> of {all} stickers
        </Text>
      </View>
      {near.length > 0 ? (
        <>
          <Text accessibilityRole="header" style={[styles.heading, { color: p.ink }]}>
            {started ? 'Almost there' : 'Good ones to start with'}
          </Text>
          {near.map(({ badge: b, share }, i) => (
            <Press
              key={b.id}
              onPress={() => setOpen(b)}
              accessibilityRole="button"
              accessibilityLabel={`${b.name}: ${todo(b, c)}`}
              style={[styles.row, i > 0 && { borderTopWidth: 1, borderTopColor: p.line }]}
            >
              <Sticker id={b.id} level={badgeLevel(b, c.badges)} size={54} />
              <View style={styles.side}>
                <View style={styles.words}>
                  <Text style={[styles.name, { color: p.ink }]}>{b.name}</Text>
                  <Text style={[styles.todo, { color: p.mute }]}>{todo(b, c)}</Text>
                </View>
                <View style={[styles.bar, { backgroundColor: p.line }]}>
                  <View style={[styles.fill, { width: `${share * 100}%`, backgroundColor: p.ink }]} />
                </View>
              </View>
            </Press>
          ))}
        </>
      ) : null}
      <Text accessibilityRole="header" style={[styles.heading, styles.allHeading, { color: p.ink }]}>All badges</Text>
      <BadgeGrid collection={c} onOpen={setOpen} />
      {open ? <BadgeDrawer badge={open} collection={c} onClose={close} /> : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { paddingHorizontal: 20, paddingBottom: 28 },
  top: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', columnGap: 12 },
  title: { fontSize: 32, lineHeight: 38, fontWeight: '700' },
  count: { fontSize: 17 },
  heading: { marginTop: 20, fontSize: 19, fontWeight: '700' },
  allHeading: { marginBottom: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 9 },
  side: { flex: 1, gap: 7 },
  // A long task goes below the name rather than being squeezed beside it.
  words: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', columnGap: 10 },
  name: { fontSize: 17, fontWeight: '600' },
  todo: { fontSize: 15 },
  bar: { height: 6, borderRadius: 3, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 3 },
});
