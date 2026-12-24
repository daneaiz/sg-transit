import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { theme } from '@transport/shared';
import { BusIcon } from './BusIcon';

export type Tab = 'quest' | 'buses' | 'me';

const TABS: { key: Tab; label: string }[] = [
  { key: 'quest', label: 'Quest' },
  { key: 'buses', label: 'Buses' },
  { key: 'me', label: 'Me' },
];

/** Dark in both modes, like the top of each screen. */
export function TabBar({ tab, onChange }: { tab: Tab; onChange(tab: Tab): void }) {
  const insets = useSafeAreaInsets();
  return (
    <View accessibilityRole="tablist" style={[styles.bar, { paddingBottom: insets.bottom }]}>
      {TABS.map(({ key, label }) => {
        const color = key === tab ? theme.accent : theme.dark.mute;
        return (
          <Pressable
            key={key}
            onPress={() => onChange(key)}
            accessibilityRole="tab"
            accessibilityState={{ selected: key === tab }}
            style={styles.tab}
          >
            <View style={styles.icon}>
              {key === 'quest' ? <FlagIcon color={color} /> : null}
              {key === 'buses' ? <BusIcon type="SD" color={color} windows={theme.light.top} /> : null}
              {key === 'me' ? <PersonIcon color={color} /> : null}
            </View>
            <Text style={[styles.label, { color }]}>{label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function FlagIcon({ color }: { color: string }) {
  return (
    <View style={styles.flagIcon}>
      <View style={[styles.pole, { backgroundColor: color }]} />
      <View style={[styles.flag, { backgroundColor: color }]} />
    </View>
  );
}

function PersonIcon({ color }: { color: string }) {
  return (
    <View style={styles.person}>
      <View style={[styles.face, { backgroundColor: color }]} />
      <View style={[styles.shoulders, { backgroundColor: color }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', backgroundColor: theme.light.top, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.dark.line },
  tab: { flex: 1, minHeight: 56, alignItems: 'center', justifyContent: 'center', gap: 3 },
  icon: { height: 22, justifyContent: 'flex-end' },
  label: { fontSize: 12, fontWeight: '700' },
  flagIcon: { flexDirection: 'row', height: 20 },
  pole: { width: 2.5, borderRadius: 1.5 },
  flag: { width: 14, height: 11, borderTopRightRadius: 3, borderBottomRightRadius: 3 },
  person: { alignItems: 'center', gap: 2 },
  face: { width: 9, height: 9, borderRadius: 4.5 },
  shoulders: { width: 18, height: 9, borderTopLeftRadius: 9, borderTopRightRadius: 9 },
});
