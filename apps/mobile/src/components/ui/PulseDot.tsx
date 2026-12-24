import { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { theme } from '@transport/shared';

const SIZE = 10;

/** A small green dot with a ring spreading from it, for something live. With Reduce Motion on, a steady ring fades in and out. */
export function PulseDot() {
  const still = useReducedMotion();
  const [spread] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const run = Animated.loop(Animated.sequence([
      Animated.timing(spread, { toValue: 1, duration: 1260, easing: Easing.out(Easing.quad), useNativeDriver: true }),
      Animated.delay(540),
    ]));
    run.start();
    return () => run.stop();
  }, [spread]);
  const scale = spread.interpolate({ inputRange: [0, 1], outputRange: still ? [1.8, 1.8] : [1, 2.4] });
  const opacity = still
    ? spread.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, 0.4, 0] })
    : spread.interpolate({ inputRange: [0, 1], outputRange: [0.6, 0] });
  return (
    <View style={styles.dot}>
      <Animated.View style={[styles.ring, { opacity, transform: [{ scale }] }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  dot: { width: SIZE, height: SIZE, borderRadius: SIZE / 2, backgroundColor: theme.arriving },
  ring: { ...StyleSheet.absoluteFill, borderRadius: SIZE / 2, backgroundColor: theme.arriving },
});
