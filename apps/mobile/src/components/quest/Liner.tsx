import { useEffect, useState } from 'react';
import { Animated, StyleSheet } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { theme } from '@transport/shared';
import { useMode } from '../../hooks/useSettings';
import { LINERS, nextLiner } from '../../lib/liners';
import { MOVE_MS, SETTLE } from '../../lib/motion';
import { Text } from '../ui/Text';

/** Long enough to read and enjoy. */
const STAY_MS = 4200;

/** A line of fun beside "Where to?", rolling over to another every few seconds. With Reduce Motion on, one stays put. */
export function Liner() {
  const mode = useMode();
  const still = useReducedMotion();
  const [at, setAt] = useState(() => nextLiner(null));
  // 0 waiting below, 1 in place, 2 gone above.
  const [roll] = useState(() => new Animated.Value(0));
  useEffect(() => {
    roll.setValue(0);
    const move = (toValue: number, delay = 0) =>
      Animated.timing(roll, { toValue, delay, duration: MOVE_MS, easing: SETTLE, useNativeDriver: true });
    const run = still ? move(1) : Animated.sequence([move(1), move(2, STAY_MS)]);
    run.start(({ finished }) => {
      if (finished && !still) setAt((last) => nextLiner(last));
    });
    return () => run.stop();
  }, [at, roll, still]);
  const go = (outputRange: number[]) => roll.interpolate({ inputRange: [0, 1, 2], outputRange });
  return (
    <Animated.View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.liner, { opacity: go([0, 1, 0]), transform: [{ translateY: still ? 0 : go([12, 0, -12]) }] }]}
    >
      <Text
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.8}
        // Softer than the label. The button is navy in light mode and near white in dark.
        style={[styles.text, { color: mode === 'dark' ? theme.light.mute : theme.light.edge }]}
      >
        {LINERS[at]}
      </Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  liner: { flex: 1 },
  text: { fontSize: 15 },
});
