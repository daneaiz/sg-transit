import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { usePalette } from '../hooks/usePalette';
import { BusIcon, Icon } from './ui/Icons';
import { Text } from './ui/Text';

export type Tab = 'quest' | 'buses' | 'saved' | 'me';

const TABS: { key: Tab; label: string }[] = [
  { key: 'quest', label: 'Quest' },
  { key: 'buses', label: 'Buses' },
  { key: 'saved', label: 'My Stops' },
  { key: 'me', label: 'Me' },
];

export function TabBar({ tab, onChange }: { tab: Tab; onChange(tab: Tab): void }) {
  const p = usePalette();
  const insets = useSafeAreaInsets();
  return (
    <View
      accessibilityRole="tablist"
      style={[styles.bar, { paddingBottom: insets.bottom, backgroundColor: p.bg, borderTopColor: p.line }]}
    >
      {TABS.map(({ key, label }) => {
        const color = key === tab ? p.ink : p.mute;
        return (
          <Pressable
            key={key}
            onPress={() => onChange(key)}
            accessibilityRole="tab"
            accessibilityState={{ selected: key === tab }}
            style={styles.tab}
          >
            {key === 'quest' ? <Icon name="flag" color={color} /> : null}
            {key === 'buses' ? <BusIcon color={color} /> : null}
            {key === 'saved' ? <Icon name="bookmark" color={color} /> : null}
            {key === 'me' ? <Icon name="user" color={color} /> : null}
            <Text style={[styles.label, { color, fontWeight: key === tab ? '700' : '500' }]}>{label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', borderTopWidth: 1 },
  tab: { flex: 1, minHeight: 60, alignItems: 'center', justifyContent: 'center', gap: 3 },
  label: { fontSize: 13 },
});
