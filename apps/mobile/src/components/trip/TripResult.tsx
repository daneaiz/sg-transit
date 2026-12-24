import { Pressable, ScrollView, StyleSheet, Text, View, useColorScheme } from 'react-native';
import { BADGES, theme } from '@transport/shared';
import type { TripResultData } from '../../hooks/questStore';
import { resultTotalLabel } from '../../lib/rideView';
import { BadgeGrid } from './BadgeGrid';

export function TripResult({ result, onDone }: { result: TripResultData; onDone(): void }) {
  const p = useColorScheme() === 'dark' ? theme.dark : theme.light;
  const { entry, rows, newBadges } = result;
  return (
    <ScrollView style={{ backgroundColor: p.bg }} contentContainerStyle={styles.content}>
      <Text accessibilityRole="header" style={[styles.headline, { color: p.ink }]}>
        {entry.finished ? `You made it to ${entry.to}` : 'You ended the trip early'}
      </Text>
      <Text style={[styles.total, { color: p.ink }]}>{resultTotalLabel(entry.points, result.sample)}</Text>

      <View>
        {rows.map((row) => (
          <View key={row.label} style={[styles.row, { borderColor: p.line }]}>
            <Text style={[styles.label, { color: p.ink }]}>{row.label}</Text>
            {row.points > 0 ? <Text style={[styles.points, { color: p.ink }]}>+{row.points}</Text> : null}
          </View>
        ))}
      </View>

      {newBadges.length > 0 ? (
        <View style={styles.badges}>
          <Text style={[styles.heading, { color: p.ink }]}>New {newBadges.length === 1 ? 'badge' : 'badges'}</Text>
          <BadgeGrid badges={BADGES.filter((b) => newBadges.includes(b.id))} earned={newBadges} />
        </View>
      ) : null}

      <Pressable onPress={onDone} accessibilityRole="button" style={styles.button}>
        <Text style={styles.buttonText}>Plan another trip</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 16 },
  headline: { fontSize: 24, fontWeight: '700' },
  total: { fontSize: 34, fontWeight: '800' },
  row: { flexDirection: 'row', gap: 12, paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth },
  label: { flex: 1, fontSize: 16 },
  points: { fontSize: 16, fontWeight: '700' },
  badges: { gap: 8 },
  heading: { fontSize: 18, fontWeight: '700' },
  button: { backgroundColor: theme.accent, borderRadius: 10, paddingVertical: 14, alignItems: 'center' },
  buttonText: { color: theme.onAccent, fontWeight: '700', fontSize: 16 },
});
