import { useEffect, useState } from 'react';
import { Animated, StyleSheet } from 'react-native';
import { theme } from '@transport/shared';
import { SCREEN_MS } from '../../lib/motion';

/** Longer than this and the map shows as it is, finished or not. */
const WAIT_MS = 2500;

/** Covers a map in its ground colour until it has drawn itself, then fades. Goes over the map, under its buttons. */
export function MapVeil({ loaded }: { loaded: boolean }) {
  const [cover] = useState(() => new Animated.Value(1));
  useEffect(() => {
    const run = Animated.timing(cover, { toValue: 0, delay: loaded ? 0 : WAIT_MS, duration: SCREEN_MS, useNativeDriver: true });
    run.start();
    return () => run.stop();
  }, [cover, loaded]);
  return <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.veil, { opacity: cover }]} />;
}

const styles = StyleSheet.create({ veil: { backgroundColor: theme.map.ground } });
