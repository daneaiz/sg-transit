import { useEffect, useState } from 'react';
import { Animated, StyleSheet } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { usePalette } from '../../hooks/usePalette';
import { SCREEN_MS, SETTLE } from '../../lib/motion';
import { OSM_ATTRIBUTION } from '../../lib/osmStyle';
import { Text } from './Text';

/** Whose map it is: OpenStreetMap asks for this on every map that uses it. Slides to a new `bottom`, clear of what covers the map there. */
export function MapCredit({ bottom = 8 }: { bottom?: number }) {
  const p = usePalette();
  const still = useReducedMotion();
  const [up] = useState(() => new Animated.Value(-bottom));
  useEffect(() => {
    const run = Animated.timing(up, { toValue: -bottom, duration: still ? 0 : SCREEN_MS, easing: SETTLE, useNativeDriver: true });
    run.start();
    return () => run.stop();
  }, [up, bottom, still]);
  return (
    <Animated.View style={[styles.place, { transform: [{ translateY: up }] }]}>
      <Text style={[styles.credit, { color: p.mute, backgroundColor: `${p.bg}cc` }]} accessibilityLabel={`Map data ${OSM_ATTRIBUTION}`}>
        {OSM_ATTRIBUTION}
      </Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  place: { position: 'absolute', left: 12, bottom: 0 },
  credit: {
    paddingHorizontal: 5, paddingVertical: 1, borderRadius: 3, overflow: 'hidden', fontSize: 11,
  },
});
