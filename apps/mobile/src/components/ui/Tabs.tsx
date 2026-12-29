import { useEffect, useState } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { usePalette } from '../../hooks/usePalette';
import { MOVE_MS, SETTLE } from '../../lib/motion';
import { Press } from './Press';
import { Text } from './Text';

/** Words side by side, with a bar that slides under the one chosen. */
export function Tabs<K extends string>({ tabs, chosen, position, onChoose }: {
  tabs: readonly { key: K; label: string }[]; chosen: K; onChoose(key: K): void;
  /** Where the bar is, counted in tabs, for when a swipe moves it. By itself it slides to the one chosen. */
  position?: ReturnType<typeof Animated.divide>;
}) {
  const p = usePalette();
  const [width, setWidth] = useState(0);
  const at = tabs.findIndex((t) => t.key === chosen);
  const [slide] = useState(() => new Animated.Value(at));
  useEffect(() => {
    Animated.timing(slide, { toValue: at, duration: MOVE_MS, easing: SETTLE, useNativeDriver: true }).start();
  }, [slide, at]);
  const last = tabs.length - 1;
  const along = { inputRange: [0, last], outputRange: [0, (width * last) / tabs.length], extrapolate: 'clamp' as const };
  const translateX = position ? position.interpolate(along) : slide.interpolate(along);
  return (
    <View accessibilityRole="tablist" onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={styles.tabs}>
      {tabs.map(({ key, label }) => (
        <Press
          key={key}
          sound="tab"
          onPress={() => onChoose(key)}
          accessibilityRole="tab"
          accessibilityState={{ selected: key === chosen }}
          style={styles.tab}
        >
          <Text style={[styles.text, { color: key === chosen ? p.ink : p.mute, fontWeight: key === chosen ? '700' : '500' }]}>{label}</Text>
        </Press>
      ))}
      <View style={[styles.under, { backgroundColor: p.line }]} />
      <Animated.View style={[styles.line, { width: `${100 / tabs.length}%`, backgroundColor: p.ink, transform: [{ translateX }] }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  tabs: { flexDirection: 'row', marginHorizontal: 20 },
  tab: { flex: 1, minHeight: 46, alignItems: 'center', justifyContent: 'center', paddingBottom: 3 },
  // Under every tab, with the bar of the chosen one on it.
  under: { position: 'absolute', left: -20, right: -20, bottom: 0, height: 1 },
  line: { position: 'absolute', left: 0, bottom: 0, height: 3 },
  text: { fontSize: 16 },
});
