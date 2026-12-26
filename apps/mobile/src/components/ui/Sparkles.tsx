import { useState } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { useLoop } from './Loading';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const STAR = require('../../../assets/images/sparkle.png');

const TWINKLE_MS = 2400;
const STEPS = Array.from({ length: 13 }, (_, i) => i / 12);

/** One star: how far its middle is from the middle of them all, and how far into its twinkle it starts, from 0 to 1. */
export type Spark = { x: number; y: number; size: number; color: string; turn: number };

/** Four-pointed stars twinkling around the middle of what they are placed in. With Reduce Motion on they stay lit. */
export function Sparkles({ sparks }: { sparks: Spark[] }) {
  const still = useReducedMotion();
  const at = useLoop(TWINKLE_MS, !still);
  // One loop drives them all: each reads it from its own turn on, so it has no seam.
  const [looks] = useState(() => sparks.map(({ turn }) => {
    const lit = STEPS.map((s) => 0.5 + 0.5 * Math.cos((s + turn) * Math.PI * 2));
    const between = (from: number, to: number) => at.interpolate({ inputRange: STEPS, outputRange: lit.map((l) => from + (to - from) * l) });
    return { opacity: between(0.35, 1), transform: [{ scale: between(0.55, 1) }] };
  }));
  return (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.middle}>
      {sparks.map(({ x, y, size, color }, i) => (
        <Animated.Image
          key={i}
          source={STAR}
          accessible={false}
          style={[{ position: 'absolute', left: x - size / 2, top: y - size / 2, width: size, height: size, tintColor: color }, still ? null : looks[i]]}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  middle: { position: 'absolute', left: '50%', top: '50%', width: 0, height: 0 },
});
