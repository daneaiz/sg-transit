import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Animated, StyleSheet } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { usePalette } from '../../hooks/usePalette';
import { MOVE_MS, SCREEN_MS, SETTLE } from '../../lib/motion';
import { OSM_ATTRIBUTION } from '../../lib/osmStyle';
import { Text } from './Text';

/** OpenStreetMap lets the credit go after five seconds, as long as it can still be found: in Settings, under "Map and bus data". */
const READ_MS = 5000;

/**
 * Whose map it is: OpenStreetMap asks for this on every map that uses it. Slides to a new `bottom`, clear of what covers the map
 * there, and fades out once it has been on screen long enough to read.
 */
export function MapCredit({ bottom = 8, left = 12 }: { bottom?: number; left?: number }) {
  const p = usePalette();
  const still = useReducedMotion();
  const [up] = useState(() => new Animated.Value(-bottom));
  const [seen] = useState(() => new Animated.Value(1));
  const [gone, setGone] = useState(false);
  // Counts only while its screen is the one showing, so a map waiting behind another does not lose it unseen.
  useFocusEffect(
    useCallback(() => {
      const run = Animated.timing(seen, { toValue: 0, duration: MOVE_MS, delay: READ_MS, easing: SETTLE, useNativeDriver: true });
      run.start(({ finished }) => {
        if (finished) setGone(true);
      });
      return () => {
        run.stop();
        seen.setValue(1);
      };
    }, [seen]),
  );
  useEffect(() => {
    const run = Animated.timing(up, { toValue: -bottom, duration: still ? 0 : SCREEN_MS, easing: SETTLE, useNativeDriver: true });
    run.start();
    return () => run.stop();
  }, [up, bottom, still]);
  if (gone) return null;
  return (
    <Animated.View pointerEvents="none" style={[styles.place, { left, opacity: seen, transform: [{ translateY: up }] }]}>
      <Text style={[styles.credit, { color: p.mute, backgroundColor: `${p.bg}cc` }]} accessibilityLabel={`Map data ${OSM_ATTRIBUTION}`}>
        {OSM_ATTRIBUTION}
      </Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  place: { position: 'absolute', bottom: 0 },
  credit: {
    paddingHorizontal: 5, paddingVertical: 1, borderRadius: 3, overflow: 'hidden', fontSize: 11,
  },
});
