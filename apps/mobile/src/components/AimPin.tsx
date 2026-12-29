import { useEffect, useState } from 'react';
import { Animated, Easing, Image, StyleSheet, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { knock } from '../lib/haptics';
import { MAP_ICONS } from '../lib/mapIcons';
import { QUICK_MS, SETTLE } from '../lib/motion';
import type { MapMode } from '../lib/osmStyle';
import { play } from '../lib/sounds';

/** none: out of sight. up: held over the map. down: standing on it. */
export type AimState = 'none' | 'up' | 'down';

/** How far up it is held, in points. */
const LIFT = 20;
/** How far it springs back up as it lands, as a part of that. */
const SPRING = 0.15;

/** The pin on a map that is moved under it. Stays in the middle, and is heard and felt as it lands. */
export function AimPin({ state, mode }: { state: AimState; mode: MapMode }) {
  const still = useReducedMotion();
  const [up] = useState(() => new Animated.Value(1));
  const [shown] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const fade = Animated.timing(shown, { toValue: state === 'none' ? 0 : 1, duration: QUICK_MS, easing: SETTLE, useNativeDriver: true });
    fade.start();
    return () => fade.stop();
  }, [shown, state]);
  useEffect(() => {
    if (state === 'none') return;
    if (still) {
      up.setValue(state === 'up' ? 1 : 0);
      return;
    }
    const to = (toValue: number, duration: number, easing: (t: number) => number) =>
      Animated.timing(up, { toValue, duration, easing, useNativeDriver: true });
    if (state === 'up') {
      const lift = to(1, QUICK_MS, SETTLE);
      lift.start();
      return () => lift.stop();
    }
    let run = to(0, 200, Easing.in(Easing.quad));
    run.start(({ finished }) => {
      if (!finished) return;
      knock();
      play('pin');
      run = Animated.sequence([to(SPRING, 100, Easing.out(Easing.quad)), to(0, 120, Easing.in(Easing.quad))]);
      run.start();
    });
    return () => run.stop();
  }, [up, state, still]);
  const translateY = up.interpolate({ inputRange: [0, 1], outputRange: [0, still ? 0 : -LIFT] });
  return (
    <View pointerEvents="none" style={styles.middle}>
      <Animated.View style={{ opacity: shown }}>
        <Animated.View style={[styles.shade, { opacity: up }]} />
        <Animated.View style={[styles.pin, { transform: [{ translateY }] }]}>
          <Image source={MAP_ICONS[mode][`pin-${mode}`]} style={styles.image} />
        </Animated.View>
      </Animated.View>
    </View>
  );
}

const WIDTH = 38;
const HEIGHT = 52;
/** Its tip reaches this far past the middle, as on the other maps. */
const PAST = 3;

const styles = StyleSheet.create({
  middle: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  // Nothing here takes up room, so that the middle of the map is at 0, 0.
  shade: { position: 'absolute', left: -6, top: -3, width: 12, height: 6, borderRadius: 6, backgroundColor: 'rgba(21, 34, 56, 0.35)' },
  pin: { position: 'absolute', left: -WIDTH / 2, top: PAST - HEIGHT },
  image: { width: WIDTH, height: HEIGHT },
});
