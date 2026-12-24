import { FlatList, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LEVEL_SIZE, levelOf, type TripLogEntry } from '@transport/shared';
import { usePalette } from '../hooks/usePalette';
import { useQuest } from '../hooks/useQuest';
import { rideLabels } from '../lib/rideView';
import { BadgeGrid } from './trip/BadgeGrid';
import { Note } from './ui/Note';
import { Text } from './ui/Text';

/** Level, badges and trip log. */
export function StatsPanel({ badge }: { /** The id of a badge to open at once. */ badge?: string }) {
  const p = usePalette();
  const { ready, collection: c } = useQuest();
  const insets = useSafeAreaInsets();
  // Zeros before the saved collection has loaded would look like it was lost.
  if (!ready) return <Note text="Loading your stats…" />;

  const { level, into, toNext } = levelOf(c.points);
  const stats = [
    { label: 'travelled', value: `${c.km > 0 ? c.km.toFixed(1) : 0} km` },
    { label: 'stops and stations', value: String(c.seen.length) },
    { label: c.trips.length === 1 ? 'trip' : 'trips', value: String(c.trips.length) },
  ];

  return (
    <FlatList
      data={c.trips}
      keyExtractor={(t, i) => `${t.at}-${i}`}
      renderItem={({ item }) => <TripRow trip={item} />}
      contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 24 + insets.bottom }}
      ListHeaderComponent={
        <View>
          <View style={styles.levelRow}>
            <Text accessibilityRole="header" style={[styles.level, { color: p.ink }]}>Level {level}</Text>
            <Text style={[styles.xp, { color: p.ink }]}>{c.points.toLocaleString('en-SG')} XP</Text>
          </View>
          <View
            accessibilityRole="progressbar"
            accessibilityValue={{ min: 0, max: LEVEL_SIZE, now: into }}
            style={[styles.bar, { backgroundColor: p.line }]}
          >
            <View style={[styles.fill, { width: `${(into / LEVEL_SIZE) * 100}%`, backgroundColor: p.ink }]} />
          </View>
          <Text style={[styles.soft, { color: p.mute }]}>{toNext} XP to Level {level + 1}</Text>

          <View style={styles.stats}>
            {stats.map((s) => (
              <View key={s.label} accessible>
                <Text style={[styles.statValue, { color: p.ink }]}>{s.value}</Text>
                <Text style={[styles.soft, { color: p.mute }]}>{s.label}</Text>
              </View>
            ))}
          </View>

          <Text accessibilityRole="header" style={[styles.heading, styles.badges, { color: p.ink }]}>Badges</Text>
          <BadgeGrid collection={c} first={badge} />
          <Text accessibilityRole="header" style={[styles.heading, styles.log, { color: p.ink }]}>Trip log</Text>
        </View>
      }
      ListEmptyComponent={
        <Text style={[styles.empty, { color: p.mute }]}>No trips yet. Finished trips show here, kept on this phone only.</Text>
      }
      ListFooterComponent={
        c.trips.length > 0 ? <Text style={[styles.footer, { color: p.mute }]}>Kept on this phone only.</Text> : undefined
      }
    />
  );
}

function TripRow({ trip }: { trip: TripLogEntry }) {
  const p = usePalette();
  const date = new Date(trip.at).toLocaleDateString('en-SG', { day: 'numeric', month: 'short' });
  const how = trip.ride ? ', just a ride' : trip.finished ? '' : ', ended early';
  return (
    <View accessible style={[styles.trip, { borderTopColor: p.line }]}>
      <View style={styles.tripText}>
        <Text style={[styles.to, { color: p.ink }]}>{trip.to}</Text>
        <Text style={[styles.soft, { color: p.mute }]}>{[...rideLabels(trip.legs), `${trip.km.toFixed(1)} km`].join(', ')}</Text>
        <Text style={[styles.soft, { color: p.mute }]}>{date}{how}</Text>
      </View>
      <Text style={[styles.tripXp, { color: p.ink }]}>{trip.points} XP</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  levelRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  level: { fontSize: 32, lineHeight: 38, fontWeight: '700' },
  xp: { fontSize: 19, fontWeight: '700' },
  bar: { height: 6, marginTop: 10, marginBottom: 8, borderRadius: 3, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 3 },
  soft: { fontSize: 15 },
  stats: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 20 },
  statValue: { fontSize: 22, lineHeight: 28, fontWeight: '700' },
  heading: { fontSize: 19, fontWeight: '700' },
  badges: { marginTop: 26, marginBottom: 14 },
  log: { marginTop: 28, marginBottom: 10 },
  empty: { fontSize: 16, lineHeight: 22 },
  trip: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingVertical: 12, borderTopWidth: 1 },
  tripText: { flex: 1, gap: 1 },
  to: { fontSize: 17, fontWeight: '600' },
  tripXp: { fontSize: 16, fontWeight: '700' },
  footer: { paddingTop: 16, fontSize: 14 },
});
