import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Modal, PanResponder, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { POINTS, theme } from '@transport/shared';
import { openRide } from '../../lib/openRide';
import type { SideQuest } from '../../lib/questHome';

type Props = { quests: SideQuest[]; onClose(): void; /** Why the list is empty. */ emptyNote: string };

/** Dragged down this far, or flicked, the drawer closes. */
const CLOSE_PX = 80;
const FLICK = 0.8;

/** The drawer of buses nearby never ridden before. Mounted only while open. */
export function SideQuests({ quests, onClose, emptyNote }: Props) {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const [y] = useState(() => new Animated.Value(height));
  const closing = useRef(false);

  useEffect(() => {
    Animated.timing(y, { toValue: 0, duration: 240, useNativeDriver: true }).start();
  }, [y]);

  const { close, pan } = useMemo(() => {
    const slideOut = () => {
      if (closing.current) return;
      closing.current = true;
      Animated.timing(y, { toValue: height, duration: 200, useNativeDriver: true }).start(onClose);
    };
    return {
      close: slideOut,
      pan: PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onPanResponderMove: (_, g) => y.setValue(Math.max(0, g.dy)),
        onPanResponderRelease: (_, g) => {
          if (g.dy > CLOSE_PX || g.vy > FLICK) slideOut();
          else Animated.spring(y, { toValue: 0, useNativeDriver: true }).start();
        },
        onPanResponderTerminate: () => Animated.spring(y, { toValue: 0, useNativeDriver: true }).start(),
      }),
    };
  }, [y, height, onClose]);

  return (
    <Modal transparent visible animationType="fade" onRequestClose={close} statusBarTranslucent>
      <View style={styles.fill}>
        <Pressable onPress={close} accessibilityRole="button" accessibilityLabel="Close side quests" style={styles.scrim} />
        <Animated.View
          accessibilityViewIsModal
          style={[styles.drawer, { maxHeight: height * 0.75, paddingBottom: insets.bottom + 12, transform: [{ translateY: y }] }]}
        >
          <View {...pan.panHandlers} style={styles.top}>
            <View style={styles.handle} />
            <Text accessibilityRole="header" style={styles.title}>Side quests</Text>
            <Text style={styles.soft}>Buses nearby you&apos;ve never taken. Ride one and get off anywhere.</Text>
          </View>
          <ScrollView>
            {quests.length === 0 ? <Text style={[styles.soft, styles.empty]}>{emptyNote}</Text> : null}
            {quests.map((q) => (
              <Quest
                key={q.key}
                quest={q}
                onPress={() => {
                  onClose();
                  openRide(q.stop, q);
                }}
              />
            ))}
          </ScrollView>
        </Animated.View>
      </View>
    </Modal>
  );
}

function Quest({ quest: q, onPress }: { quest: SideQuest; onPress(): void }) {
  const arriving = q.minutes <= 1;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={
        `Bus ${q.service}, ${arriving ? 'arriving' : `${q.minutes} min`}, at ${q.stopName}. ` +
        `First ride earns ${POINTS.firstRide} XP`
      }
      style={styles.quest}
    >
      <Text style={styles.service} numberOfLines={1} adjustsFontSizeToFit>{q.service}</Text>
      <View style={styles.fill}>
        <Text style={styles.stop} numberOfLines={1}>{q.stopName}</Text>
        <Text style={styles.reward}>First ride +{POINTS.firstRide} XP</Text>
      </View>
      <Text style={[styles.time, arriving && styles.arriving]}>{arriving ? 'Arr' : `${q.minutes} min`}</Text>
    </Pressable>
  );
}

const d = theme.dark;
const styles = StyleSheet.create({
  fill: { flex: 1 },
  scrim: { ...StyleSheet.absoluteFill, backgroundColor: '#00000099' },
  drawer: {
    position: 'absolute', left: 0, right: 0, bottom: 0, borderTopLeftRadius: 20, borderTopRightRadius: 20,
    backgroundColor: theme.light.top,
  },
  // Not selectable, so that dragging on the words moves the drawer.
  top: { paddingHorizontal: 16, paddingBottom: 12, gap: 4, userSelect: 'none' },
  handle: { alignSelf: 'center', width: 36, height: 4, borderRadius: 2, marginTop: 8, marginBottom: 12, backgroundColor: d.line },
  title: { color: '#fff', fontSize: 22, fontWeight: '800' },
  soft: { color: d.mute, fontSize: 14 },
  empty: { paddingHorizontal: 16, paddingVertical: 24 },
  quest: {
    flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 64, paddingHorizontal: 16, paddingVertical: 10,
    borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: d.line,
  },
  service: { width: 60, color: '#fff', fontSize: 22, fontWeight: '800' },
  stop: { color: '#fff', fontSize: 15, fontWeight: '600' },
  reward: { color: d.mute, fontSize: 13 },
  time: {
    paddingHorizontal: 8, paddingVertical: 4, borderRadius: theme.radius, overflow: 'hidden',
    color: '#fff', fontSize: 15, fontWeight: '700', fontVariant: ['tabular-nums'],
  },
  arriving: { color: theme.onAccent, backgroundColor: theme.arriving },
});
