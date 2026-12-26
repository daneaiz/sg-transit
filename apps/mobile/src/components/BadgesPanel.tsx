import { useCallback, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View, type ScrollViewInstance } from 'react-native';
import type { Badge } from '@transport/shared';
import { usePalette } from '../hooks/usePalette';
import { useQuest } from '../hooks/useQuest';
import { stickerCount, type EarnedSticker } from '../lib/badges';
import { BadgeDrawer, BadgeGrid } from './trip/BadgeGrid';
import { LoadingNote } from './ui/Loading';
import { Text } from './ui/Text';

/** How far down the screen a row must be before it is scrolled up to, and where it is scrolled to. */
const ROW_AT = 260;

/** The sticker book: every badge, as the rider calls them, stickers. A tap on one shows its levels. */
export function BadgesPanel({ landing }: { /** Stickers just out of the pack, to land in their places. */ landing: EarnedSticker[] }) {
  const p = usePalette();
  const { ready, collection: c } = useQuest();
  const [open, setOpen] = useState<Badge | null>(null);
  const close = useCallback(() => setOpen(null), []);

  // Brings the first one landing into view, once it is known where it is and how far the page goes.
  const page = useRef<ScrollViewInstance>(null);
  const known = useRef<{ row?: number; view?: number; content?: number; done?: true }>({});
  const place = (now: { row?: number; view?: number; content?: number }) => {
    const k = Object.assign(known.current, now);
    if (k.done || k.row === undefined || !k.view || !k.content) return;
    k.done = true;
    const y = Math.min(k.row - ROW_AT, k.content - k.view);
    if (y > 0) page.current?.scrollTo({ y, animated: false });
  };
  // Empty outlines before the saved collection has loaded would look like it was lost.
  if (!ready) return <LoadingNote text="Loading your stickers" />;

  const { held, all } = stickerCount(c);
  return (
    <ScrollView
      ref={page}
      onLayout={(e) => place({ view: e.nativeEvent.layout.height })}
      onContentSizeChange={(_, content) => place({ content })}
      contentContainerStyle={styles.page}
    >
      <View style={styles.top}>
        <Text accessibilityRole="header" style={[styles.title, { color: p.ink }]}>Stickers</Text>
        <Text style={[styles.count, { color: p.mute }]}>
          <Text style={{ color: p.ink, fontWeight: '700' }}>{held}</Text> of {all} collected
        </Text>
      </View>
      <BadgeGrid collection={c} onOpen={setOpen} landing={landing} onPlaced={(row) => place({ row })} />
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
