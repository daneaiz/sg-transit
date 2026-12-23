import { FlatList, StyleSheet, Text, View, useColorScheme } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BADGES, LEVEL_SIZE, levelOf, theme, type TripLogEntry } from '@transport/shared';
import { BadgeGrid } from '../components/trip/BadgeGrid';
import { useQuest } from '../hooks/useQuest';
import { rideLabels } from '../lib/rideView';

export default function CollectionScreen() {
  const p = useColorScheme() === 'dark' ? theme.dark : theme.light;
  const { ready, collection: c } = useQuest();
  const insets = useSafeAreaInsets();
  // Zeros before the saved collection has loaded would look like it was lost.
  if (!ready) return <Text style={[styles.loading, { color: p.mute }]}>Loading your collection…</Text>;

  const { level, into, toNext } = levelOf(c.points);
  const stats = [
    { label: 'km travelled', value: c.km.toFixed(1) },
    { label: 'stops and stations seen', value: String(c.seen.length) },
    { label: 'trips', value: String(c.trips.length) },
  ];

  return (
    <FlatList
      data={c.trips}
      keyExtractor={(t, i) => `${t.at}-${i}`}
      renderItem={({ item }) => <TripRow trip={item} />}
      contentContainerStyle={[styles.content, { paddingBottom: 16 + insets.bottom }]}
      ListHeaderComponent={
        <View style={styles.summary}>
          <View style={styles.level}>
            <Text style={[styles.points, { color: p.ink }]}>{c.points} points</Text>
            <Text style={[styles.heading, { color: p.ink }]}>Level {level}</Text>
            <View
              accessibilityRole="progressbar"
              accessibilityValue={{ min: 0, max: LEVEL_SIZE, now: into }}
              style={[styles.bar, { backgroundColor: p.line }]}
            >
              <View style={[styles.fill, { width: `${(into / LEVEL_SIZE) * 100}%` }]} />
            </View>
            <Text style={{ color: p.mute }}>{toNext} to level {level + 1}</Text>
          </View>

          <View style={styles.stats}>
            {stats.map((s) => (
              <View key={s.label} accessible style={[styles.stat, { backgroundColor: p.panel, borderColor: p.line }]}>
                <Text style={[styles.statValue, { color: p.ink }]}>{s.value}</Text>
                <Text style={[styles.small, { color: p.mute }]}>{s.label}</Text>
              </View>
            ))}
          </View>

          <Text style={[styles.heading, { color: p.ink }]}>Badges</Text>
          <BadgeGrid badges={BADGES} earned={c.badges} />
          <Text style={[styles.heading, { color: p.ink }]}>Trip log</Text>
        </View>
      }
      ListEmptyComponent={<Text style={{ color: p.mute }}>No trips yet.</Text>}
      ListFooterComponent={
        <Text style={[styles.footer, { color: p.mute }]}>Kept on this phone only. No account.</Text>
      }
    />
  );
}

function TripRow({ trip }: { trip: TripLogEntry }) {
  const p = useColorScheme() === 'dark' ? theme.dark : theme.light;
  const date = new Date(trip.at).toLocaleDateString('en-SG', { day: 'numeric', month: 'short', year: 'numeric' });
  return (
    <View accessible style={[styles.trip, { borderColor: p.line }]}>
      <View style={styles.tripTop}>
        <Text style={[styles.to, { color: p.ink }]}>{trip.to}</Text>
        <Text style={[styles.to, { color: p.ink }]}>{trip.points} pts</Text>
      </View>
      <Text style={{ color: p.mute }}>
        {rideLabels(trip.legs).join(' · ')} · {trip.km.toFixed(1)} km
      </Text>
      <Text style={[styles.small, { color: p.mute }]}>
        {date} · {trip.finished ? 'finished' : 'ended early'}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  loading: { padding: 16, textAlign: 'center' },
  content: { padding: 16 },
  summary: { gap: 16, marginBottom: 8 },
  level: { gap: 6 },
  points: { fontSize: 34, fontWeight: '800' },
  heading: { fontSize: 18, fontWeight: '700' },
  bar: { height: 10, borderRadius: 5, overflow: 'hidden' },
  fill: { height: '100%', backgroundColor: theme.accent },
  stats: { flexDirection: 'row', gap: 8 },
  stat: { flex: 1, padding: 10, borderWidth: 1, borderRadius: theme.radius, gap: 2 },
  statValue: { fontSize: 20, fontWeight: '700' },
  small: { fontSize: 13 },
  trip: { paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth, gap: 2 },
  tripTop: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  to: { flexShrink: 1, fontSize: 16, fontWeight: '600' },
  footer: { textAlign: 'center', fontSize: 13, paddingTop: 24 },
});
