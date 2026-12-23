import { StyleSheet, Text, View, useColorScheme } from 'react-native';
import { theme, type Badge } from '@transport/shared';

/** Badges two to a row; ones not in `earned` are dimmed. */
export function BadgeGrid({ badges, earned }: { badges: Badge[]; earned: string[] }) {
  const p = useColorScheme() === 'dark' ? theme.dark : theme.light;
  return (
    <View style={styles.grid}>
      {badges.map((b) => {
        const has = earned.includes(b.id);
        return (
          <View
            key={b.id}
            accessible
            accessibilityLabel={`${b.name}, ${has ? 'earned' : 'locked'}. ${b.how}`}
            style={[styles.badge, { backgroundColor: p.panel, borderColor: p.line, opacity: has ? 1 : 0.4 }]}
          >
            <Text style={[styles.name, { color: p.ink }]}>{b.name}</Text>
            <Text style={[styles.how, { color: p.mute }]}>{b.how}</Text>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 8 },
  badge: { width: '48.5%', padding: 12, borderWidth: 1, borderRadius: theme.radius, gap: 4 },
  name: { fontWeight: '700' },
  how: { fontSize: 13 },
});
