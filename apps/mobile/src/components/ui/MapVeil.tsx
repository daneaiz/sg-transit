import { useEffect, useState } from 'react';
import { Animated, StyleSheet } from 'react-native';
import type { MapColors } from '@transport/shared';
import { SCREEN_MS } from '../../lib/motion';
import { LoadingBus } from './Loading';

/**
 * Covers a map in its ground colour, with a bus driving on it, until it is ready (see useMapLoaded), then fades. Goes
 * over the map, under its buttons. top: how much of the map something else covers, to centre the bus below that.
 */
export function MapVeil({ ready, colors, top = 0 }: { ready: boolean; colors: MapColors; top?: number }) {
  const [cover] = useState(() => new Animated.Value(1));
  // Taken away once faded, so the bus does not drive on unseen.
  const [gone, setGone] = useState(false);
  useEffect(() => {
    if (!ready) return;
    const run = Animated.timing(cover, { toValue: 0, duration: SCREEN_MS, useNativeDriver: true });
    run.start(({ finished }) => {
      if (finished) setGone(true);
    });
    return () => run.stop();
  }, [cover, ready]);
  if (gone) return null;
  return (
    <Animated.View
      pointerEvents="none"
      accessible={!ready}
      accessibilityLabel="Loading map"
      style={[StyleSheet.absoluteFill, styles.veil, { paddingTop: top, backgroundColor: colors.ground, opacity: cover }]}
    >
      <LoadingBus map={colors} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  veil: { alignItems: 'center', justifyContent: 'center' },
});
