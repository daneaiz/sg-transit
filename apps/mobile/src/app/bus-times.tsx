import { useState } from 'react';
import { Pressable, StyleSheet, Text, View, useColorScheme } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { theme } from '@transport/shared';
import { MapScreen } from '../components/MapScreen';
import { NearbyScreen } from '../components/NearbyScreen';
import { SavedScreen } from '../components/SavedScreen';
import { getPart, setPart, type BusPart } from '../lib/busTimesPart';

const PARTS: { key: BusPart; label: string; Screen: () => React.JSX.Element }[] = [
  { key: 'nearby', label: 'Nearby', Screen: NearbyScreen },
  { key: 'map', label: 'Map', Screen: MapScreen },
  { key: 'saved', label: 'My stops', Screen: SavedScreen },
];

export default function BusTimes() {
  const p = useColorScheme() === 'dark' ? theme.dark : theme.light;
  const insets = useSafeAreaInsets();
  const [part, setShown] = useState(getPart);
  // Only the chosen part is mounted, so the others stop polling.
  const { Screen } = PARTS.find((x) => x.key === part)!;

  const choose = (next: BusPart) => {
    setPart(next);
    setShown(next);
  };

  return (
    <View style={[styles.fill, { backgroundColor: p.bg, paddingBottom: insets.bottom }]}>
      <View accessibilityRole="tablist" style={[styles.switch, { backgroundColor: p.panel, borderColor: p.line }]}>
        {PARTS.map(({ key, label }) => (
          <Pressable
            key={key}
            onPress={() => choose(key)}
            accessibilityRole="tab"
            accessibilityState={{ selected: key === part }}
            style={[styles.option, key === part && { backgroundColor: p.ink }]}
          >
            <Text style={[styles.label, { color: key === part ? p.bg : p.ink }]}>{label}</Text>
          </Pressable>
        ))}
      </View>
      <View style={styles.fill}>
        <Screen />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  switch: {
    flexDirection: 'row', marginHorizontal: 12, marginVertical: 8, padding: 3, borderWidth: 1,
    borderRadius: theme.radius,
  },
  option: { flex: 1, minHeight: 38, alignItems: 'center', justifyContent: 'center', borderRadius: theme.radius - 3 },
  label: { fontSize: 15, fontWeight: '600' },
});
