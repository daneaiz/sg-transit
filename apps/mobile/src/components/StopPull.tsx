import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { distanceKm, type BusStop, type Point } from '@transport/shared';
import { usePalette } from '../hooks/usePalette';
import type { usePullUp } from '../hooks/usePullUp';
import { SCREEN_MS, SETTLE } from '../lib/motion';
import { DRAWER } from '../lib/stopDrawer';
import { servedBothWays } from '../lib/stopView';
import { PlacesTabs } from './PlacesTabs';
import { StopCard } from './StopCard';
import { Appear } from './ui/Appear';
import { Icon } from './ui/Icons';
import { Press } from './ui/Press';
import { Text } from './ui/Text';

const TOP = 24;
/** The line at its foot, in the place of the tabs. */
const LINE = 46;
/** A stop with its times, and with a line more under them that says where each bus goes. */
const STOP = { usual: 109, bothWays: 130 };
/** What it shows while closed, until that is measured: its handle, a stop with its times, and the line. */
export const usualPeek = TOP + STOP.usual + LINE;

type Shown = { code: string; stop?: BusStop };

/**
 * The buses of a stop, over the foot of the map it was tapped on. Pulled up, or with a tap on its line, it shows what they go
 * past. Slides in when given a code, and away when that becomes null. Lies at the bottom of its parent.
 */
export function StopPull({ code, stop, me, refreshToken, height, peek, onPeek, pull }: {
  code: string | null;
  stop?: BusStop;
  me: Point | null | undefined;
  refreshToken: number;
  height: number;
  /** How much of it shows while closed, as it told `onPeek`. */
  peek: number;
  onPeek(peek: number): void;
  pull: ReturnType<typeof usePullUp>;
}) {
  const still = useReducedMotion();
  const p = usePalette();
  const { open, at, whole, toggle, settle } = pull;
  // The stop it had stays on it while it slides away.
  const [kept, setKept] = useState<Shown | null>(null);
  if (code !== null && kept?.code !== code) setKept({ code, stop });
  const shown = code !== null;

  /** 0 away, 1 there. */
  const [here] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (!shown) settle(false);
    const run = Animated.timing(here, { toValue: shown ? 1 : 0, duration: SCREEN_MS, easing: SETTLE, useNativeDriver: true });
    run.start(({ finished }) => {
      if (finished && !shown) setKept(null);
    });
    return () => run.stop();
  }, [here, shown]); // eslint-disable-line react-hooks/exhaustive-deps

  /** How far down it lies while closed. Slides to a new value while the card is there, as when a stop has more to say. */
  const travel = height - peek;
  const [way] = useState(() => new Animated.Value(travel));
  const there = useRef(false);
  useEffect(() => {
    const run = Animated.timing(way, { toValue: travel, duration: there.current && !still ? SCREEN_MS : 0, easing: SETTLE, useNativeDriver: true });
    run.start();
    there.current = shown;
    return () => run.stop();
  }, [way, travel, shown, still]);

  const moved = useMemo(() => {
    const down = Animated.multiply(way, Animated.subtract(1, at));
    const away = here.interpolate({ inputRange: [0, 1], outputRange: [still ? 0 : peek, 0] });
    return { opacity: still ? here : 1, transform: [{ translateY: Animated.add(down, away) }] };
  }, [way, at, here, still, peek]);
  const lineSeen = useMemo(() => at.interpolate({ inputRange: [0, 0.6], outputRange: [1, 0], extrapolate: 'clamp' }), [at]);

  if (!kept) return null;
  const km = me && kept.stop ? distanceKm(me, kept.stop) : undefined;
  return (
    <Animated.View {...whole} pointerEvents={shown ? 'auto' : 'none'} style={[styles.card, { height, backgroundColor: p.bg }, moved]}>
      <PlacesTabs
        stop={kept.code} pull={pull} foot={12}
        above={
          <View onLayout={(e) => onPeek(Math.round(e.nativeEvent.layout.height) + LINE)}>
            <Pressable
              onPress={toggle} accessible={open} accessibilityRole="button" accessibilityState={{ expanded: open }}
              accessibilityLabel="Show only this stop" style={styles.top}
            >
              <View style={[styles.handle, { backgroundColor: p.mute }]} />
            </Pressable>
            <Appear key={kept.code} from={0}>
              <StopCard alone code={kept.code} stop={kept.stop} km={km} refreshToken={refreshToken} style={[styles.stop, { minHeight: servedBothWays(kept.code) ? STOP.bothWays : STOP.usual }]} />
            </Appear>
          </View>
        }
        cover={
          <Animated.View
            pointerEvents={open ? 'none' : 'auto'} accessibilityElementsHidden={open} importantForAccessibility={open ? 'no-hide-descendants' : 'auto'}
            style={[styles.cover, { opacity: lineSeen, backgroundColor: p.bg, borderTopColor: p.line }]}
          >
            <Press onPress={toggle} accessibilityRole="button" accessibilityState={{ expanded: false }} style={styles.line}>
              <Text style={[styles.words, { color: p.ink }]} numberOfLines={1}>See where these buses take you</Text>
              <Icon name="chevron-up" size={20} color={p.mute} />
            </Press>
          </Animated.View>
        }
      />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: {
    // Not selectable, so that dragging on the words moves the card.
    position: 'absolute', left: 0, right: 0, bottom: 0, overflow: 'hidden', userSelect: 'none',
    borderTopLeftRadius: DRAWER.radius, borderTopRightRadius: DRAWER.radius,
  },
  top: { height: TOP, alignItems: 'center', paddingTop: 10 },
  handle: { width: 36, height: 4, borderRadius: 2 },
  stop: { paddingTop: 4, paddingBottom: 12 },
  cover: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, borderTopWidth: 1 },
  line: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingHorizontal: 20 },
  words: { flexShrink: 1, fontSize: 16, fontWeight: '500' },
});
