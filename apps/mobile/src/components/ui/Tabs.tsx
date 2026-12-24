import { Pressable, StyleSheet, View } from 'react-native';
import { usePalette } from '../../hooks/usePalette';
import { Text } from './Text';

/** Switches between the views of a list. The chosen one is underlined. */
export function Tabs<K extends string>({ tabs, chosen, onChoose }: {
  tabs: { key: K; label: string }[]; chosen: K; onChoose(key: K): void;
}) {
  const p = usePalette();
  return (
    <View accessibilityRole="tablist" style={styles.tabs}>
      {tabs.map(({ key, label }) => (
        <Pressable
          key={key}
          onPress={() => onChoose(key)}
          accessibilityRole="tab"
          accessibilityState={{ selected: key === chosen }}
          style={[styles.tab, key === chosen && { borderBottomColor: p.ink }]}
        >
          <Text style={[styles.text, { color: key === chosen ? p.ink : p.mute, fontWeight: key === chosen ? '700' : '500' }]}>{label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  tabs: { flexDirection: 'row', marginHorizontal: 20 },
  tab: { flex: 1, minHeight: 46, alignItems: 'center', justifyContent: 'center', borderBottomWidth: 3, borderBottomColor: 'transparent' },
  text: { fontSize: 16 },
});
