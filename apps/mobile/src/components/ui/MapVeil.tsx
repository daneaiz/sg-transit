import { useEffect, useState } from 'react';
import { Animated, StyleSheet } from 'react-native';
import { SCREEN_MS } from '../../lib/motion';

/** Covers a map in its ground colour until it is ready (see useMapLoaded), then fades. Goes over the map, under its buttons. */
export function MapVeil({ ready, ground }: { ready: boolean; ground: string }) {
  const [cover] = useState(() => new Animated.Value(1));
  useEffect(() => {
    if (!ready) return;
    const run = Animated.timing(cover, { toValue: 0, duration: SCREEN_MS, useNativeDriver: true });
    run.start();
    return () => run.stop();
  }, [cover, ready]);
  return <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: ground, opacity: cover }]} />;
}
