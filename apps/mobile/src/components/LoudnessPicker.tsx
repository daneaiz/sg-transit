import { useEffect, useState } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { usePalette } from '../hooks/usePalette';
import { LEVELS, type Loudness } from '../lib/loudness';
import { QUICK_MS } from '../lib/motion';
import { Press } from './ui/Press';

/** Five bars, each taller than the last: a tap on one lights all up to it. */
export function LoudnessPicker({ name, level, onChange }: { name: string; level: Loudness; onChange(level: Loudness): void }) {
  const step = (by: number) => {
    const next = LEVELS.find((l) => l === level + by);
    if (next) onChange(next);
  };
  return (
    <View
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={`${name}, loudness`}
      accessibilityValue={{ min: 1, max: 5, now: level, text: `${level} of 5` }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => step(e.nativeEvent.actionName === 'increment' ? 1 : -1)}
      style={styles.bars}
    >
      {LEVELS.map((l) => (
        // The sound being set is what is heard, not a tap over it.
        <Press key={l} sound={null} onPress={() => onChange(l)} style={styles.touch}>
          <Bar height={6 + l * 4} on={l <= level} />
        </Press>
      ))}
    </View>
  );
}

function Bar({ height, on }: { height: number; on: boolean }) {
  const p = usePalette();
  const [lit] = useState(() => new Animated.Value(on ? 1 : 0));
  useEffect(() => {
    const run = Animated.timing(lit, { toValue: on ? 1 : 0, duration: QUICK_MS, useNativeDriver: true });
    run.start();
    return () => run.stop();
  }, [on, lit]);
  return (
    <View style={[styles.bar, { height, backgroundColor: p.line }]}>
      <Animated.View style={[styles.lit, { backgroundColor: p.button, opacity: lit }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  // The last bar ends where the switches do.
  bars: { flexDirection: 'row', marginRight: -5 },
  // Side by side with no gaps, so a finger always lands on one.
  touch: { width: 32, height: 50, alignItems: 'center', justifyContent: 'flex-end', paddingBottom: 12 },
  bar: { width: 22, borderRadius: 4, overflow: 'hidden' },
  lit: { flex: 1 },
});
