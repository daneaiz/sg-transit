import { useCallback, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View, type ScrollViewInstance } from 'react-native';
import type { Badge } from '@transport/shared';
import { usePalette } from '../hooks/usePalette';
import { useQuest } from '../hooks/useQuest';
import { stickerCount, type EarnedSticker } from '../lib/badges';
import { nextGoal } from '../lib/questHome';
import { GoalText } from './GoalText';
import { BadgeDrawer, BadgeGrid } from './trip/BadgeGrid';
import { LoadingNote } from './ui/Loading';
import { PanelTop } from './ui/PanelTop';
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
  const count = ready ? stickerCount(c) : null;
  const goal = ready ? nextGoal(c) : null;
  return (
    <View style={styles.fill}>
      <PanelTop title="Stickers">
        {count ? (
          <Text style={[styles.count, { color: p.mute }]}>
            <Text style={{ color: p.ink, fontWeight: '700' }}>{count.held}</Text> of {count.all} collected
          </Text>
        ) : null}
      </PanelTop>
      {/* Empty outlines before the saved collection has loaded would look like it was lost. */}
      {ready ? (
        <ScrollView
          ref={page}
          onLayout={(e) => place({ view: e.nativeEvent.layout.height })}
          onContentSizeChange={(_, content) => place({ content })}
          contentContainerStyle={styles.page}
        >
          <BadgeGrid collection={c} onOpen={setOpen} landing={landing} onPlaced={(row) => place({ row })} />
        </ScrollView>
      ) : <LoadingNote text="Loading your stickers" />}
      {/* Always here, even once taken off Home. With every sticker held, what is next is an XP level: not for this page. */}
      {goal?.rest ? <View accessible style={[styles.goal, { borderTopColor: p.line }]}><GoalText goal={goal} /></View> : null}
      {open ? <BadgeDrawer badge={open} collection={c} onClose={close} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  // Room above for the glow of a sticker landing in the first row.
  page: { paddingHorizontal: 20, paddingTop: 22, paddingBottom: 28 },
  goal: { flexDirection: 'row', alignItems: 'center', minHeight: 48, paddingHorizontal: 20, paddingVertical: 12, borderTopWidth: 1 },
  // On the same line as the title's larger letters.
  count: { top: 5, fontSize: 17, lineHeight: 21 },
});
