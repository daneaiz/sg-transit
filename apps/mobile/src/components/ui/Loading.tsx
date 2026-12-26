import { useEffect, useState, type ReactNode } from 'react';
import { Animated, Easing, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { theme } from '@transport/shared';
import { usePalette } from '../../hooks/usePalette';
import { useMode } from '../../hooks/useSettings';
import { Appear } from './Appear';
import { Text } from './Text';

/** What loads faster than this shows no animation, which would only flash. */
const WAIT_MS = 250;

/** Goes from 0 to 1 over and over. */
/** From 0 to 1 over and over, while on. */
export function useLoop(duration: number, on = true): Animated.Value {
  const [at] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (!on) return;
    const run = Animated.loop(Animated.timing(at, { toValue: 1, duration, easing: Easing.linear, useNativeDriver: true }));
    run.start();
    return () => run.stop();
  }, [at, duration, on]);
  return at;
}

/** With Reduce Motion on, nothing moves: the drawing only fades gently in and out. */
function Breathe({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const at = useLoop(1800);
  const opacity = at.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0.45, 1, 0.45] });
  return <Animated.View style={[style, { opacity }]}>{children}</Animated.View>;
}

// The drawing, on a grid of 96 by 48. Both pictures are see-through where the ground shows, and take the ink's colour.
/* eslint-disable @typescript-eslint/no-require-imports */
const BODY = require('../../../assets/images/loading-bus.png');
const WHEEL = require('../../../assets/images/loading-wheel.png');
/* eslint-enable @typescript-eslint/no-require-imports */
const WHEEL_SIZE = 14;
const WHEELS = [32, 64];
const ROAD_PITCH = 6;
/** The road slides by this much, then starts over. */
const ROAD_SLIDE = 2 * ROAD_PITCH;
const ROAD_DOTS = Array.from({ length: 18 }, (_, i) => i);

type Colours = { ink: string; road: string };

function Road({ road }: { road: string }) {
  return ROAD_DOTS.map((i) => <View key={i} style={[styles.roadDot, { left: i * ROAD_PITCH, backgroundColor: road }]} />);
}

function DrivingBus({ ink, road }: Colours) {
  const bob = useLoop(600);
  const turn = useLoop(800);
  const slide = useLoop(500);
  const translateY = bob.interpolate({ inputRange: [0, 0.25, 0.5, 0.75, 1], outputRange: [0, -0.8, -1.6, -0.8, 0] });
  const rotate = turn.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });
  const translateX = slide.interpolate({ inputRange: [0, 1], outputRange: [0, -ROAD_SLIDE] });
  return (
    <View style={styles.bus}>
      <Animated.Image source={BODY} tintColor={ink} style={[styles.body, { transform: [{ translateY }] }]} />
      {WHEELS.map((x) => (
        <Animated.Image key={x} source={WHEEL} tintColor={ink} style={[styles.wheel, { left: x - WHEEL_SIZE / 2, transform: [{ rotate }] }]} />
      ))}
      <Animated.View style={[styles.road, { transform: [{ translateX }] }]}><Road road={road} /></Animated.View>
    </View>
  );
}

function StillBus({ ink, road }: Colours) {
  return (
    <Breathe style={styles.bus}>
      <Animated.Image source={BODY} tintColor={ink} style={styles.body} />
      {WHEELS.map((x) => <Animated.Image key={x} source={WHEEL} tintColor={ink} style={[styles.wheel, { left: x - WHEEL_SIZE / 2 }]} />)}
      <View style={styles.road}><Road road={road} /></View>
    </Breathe>
  );
}

/** A small bus driving along, for a wait with room around it. It drives on the ground of a map in that map's colours. */
export function LoadingBus({ map }: { map?: { ink: string; stop: string } }) {
  const p = usePalette();
  const still = useReducedMotion();
  const mode = useMode();
  const Bus = still ? StillBus : DrivingBus;
  return (
    <Appear from={0} delay={WAIT_MS}>
      <Bus ink={map?.ink ?? p.ink} road={map?.stop ?? (mode === 'dark' ? theme.mapDark : theme.map).stop} />
    </Appear>
  );
}

/** The bus with what is loading below it, where a list or a page will be. */
export function LoadingNote({ text }: { text: string }) {
  const p = usePalette();
  return (
    <View accessible accessibilityRole="progressbar" accessibilityLabel={text} style={styles.note}>
      <LoadingBus />
      <Appear from={0} delay={WAIT_MS}><Text style={[styles.noteText, { color: p.mute }]}>{text}</Text></Appear>
    </View>
  );
}

const DOTS_MS = 1200;
const DOTS = [0, 1, 2];

function Dot({ at, turn, color }: { at: Animated.Value; turn: number; color: string }) {
  // Lit a quarter of the way in, out by 0.6; each dot a sixth of the way after the one before.
  const late = turn / 6;
  const opacity = at.interpolate({
    inputRange: late === 0 ? [0, 0.25, 0.6, 1] : [0, late, late + 0.25, Math.min(late + 0.6, 1), 1.01],
    outputRange: late === 0 ? [0.25, 1, 0.25, 0.25] : [0.25, 0.25, 1, 0.25, 0.25],
  });
  return <Animated.View style={[styles.dot, { backgroundColor: color, opacity }]} />;
}

function MovingDots({ color }: { color: string }) {
  const at = useLoop(DOTS_MS);
  return <View style={styles.dots}>{DOTS.map((i) => <Dot key={i} at={at} turn={i} color={color} />)}</View>;
}

/** Three dots lighting up in turn, for a wait in a tight space. Not read out: the words beside it are. */
export function LoadingDots({ color }: { color?: string }) {
  const p = usePalette();
  const still = useReducedMotion();
  const ink = color ?? p.ink;
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Appear from={0} delay={WAIT_MS}>
        {still
          ? <Breathe style={styles.dots}>{DOTS.map((i) => <View key={i} style={[styles.dot, { backgroundColor: ink }]} />)}</Breathe>
          : <MovingDots color={ink} />}
      </Appear>
    </View>
  );
}

/** The dots with what is loading beside them, on one line. */
export function LoadingLine({ text, small, style }: { text: string; /** In the size of a detail under a name. */ small?: boolean; style?: StyleProp<ViewStyle> }) {
  const p = usePalette();
  return (
    <View accessible accessibilityRole="progressbar" accessibilityLabel={text} style={[styles.line, style]}>
      <LoadingDots />
      <Appear from={0} delay={WAIT_MS} style={styles.lineWords}><Text style={[styles.lineText, small && styles.lineSmall, { color: p.mute }]}>{text}</Text></Appear>
    </View>
  );
}

const styles = StyleSheet.create({
  bus: { width: 96, height: 48, overflow: 'hidden' },
  body: { position: 'absolute', left: 0, top: 0, width: 96, height: 48 },
  wheel: { position: 'absolute', top: 39 - WHEEL_SIZE / 2, width: WHEEL_SIZE, height: WHEEL_SIZE },
  road: { position: 'absolute', left: 0.75, top: 45.25, width: 18 * ROAD_PITCH, height: 2.5 },
  roadDot: { position: 'absolute', top: 0, width: 2.5, height: 2.5, borderRadius: 1.25 },
  note: { alignItems: 'center', gap: 12, paddingHorizontal: 20, paddingVertical: 44 },
  noteText: { fontSize: 17, lineHeight: 22, textAlign: 'center' },
  dots: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  dot: { width: 5, height: 5, borderRadius: 2.5 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  lineWords: { flexShrink: 1 },
  lineSmall: { fontSize: 15, lineHeight: 19 },
  lineText: { fontSize: 16, lineHeight: 21 },
});
