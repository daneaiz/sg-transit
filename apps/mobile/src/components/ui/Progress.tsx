import { useEffect, useState } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { MOVE_MS, SETTLE } from '../../lib/motion';

const GROW_MS = 700;

/** The share of the level last shown, so that XP earned since is seen to be added. */
let lastLevelShare: number | undefined;

/** The bar of XP towards the next level. Grows from where it was last seen, or from empty on a new level. */
export function LevelBar({ share, color, track }: { share: number; color: string; track: string }) {
  const [at] = useState(() => new Animated.Value(lastLevelShare === undefined ? share : lastLevelShare <= share ? lastLevelShare : 0));
  useEffect(() => {
    lastLevelShare = share;
    // Once the screen it is on has arrived.
    const run = Animated.timing(at, { toValue: share, duration: GROW_MS, delay: MOVE_MS, easing: SETTLE, useNativeDriver: false });
    run.start();
    return () => run.stop();
  }, [at, share]);
  const width = at.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] });
  return (
    <View style={[styles.bar, { backgroundColor: track }]}>
      <Animated.View style={[styles.fill, { width, backgroundColor: color }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { height: 6, borderRadius: 3, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 3 },
});
