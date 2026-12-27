import { useCallback, useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LEVEL_SIZE, levelOf, type TripLogEntry } from '@transport/shared';
import { useEmoji } from '../hooks/useEmoji';
import { usePalette } from '../hooks/usePalette';
import { useQuest } from '../hooks/useQuest';
import { toEdges } from '../lib/edges';
import { rideLabels } from '../lib/rideView';
import { EmojiPicker } from './EmojiPicker';
import { Emoji } from './ui/Emoji';
import { Icon } from './ui/Icons';
import { LoadingNote } from './ui/Loading';
import { Press } from './ui/Press';
import { SectionHead } from './ui/SectionHead';
import { LevelBar } from './ui/Progress';
import { Text } from './ui/Text';

/** The rider's emoji, level, totals and trip log. */
export function StatsPanel({ onSettings }: { /** Opens the settings, from the gear. */ onSettings(): void }) {
  const p = usePalette();
  const { ready, collection: c } = useQuest();
  const insets = useSafeAreaInsets();
  const emoji = useEmoji();
  const [picking, setPicking] = useState(false);
  const donePicking = useCallback(() => setPicking(false), []);
  // Zeros before the saved collection has loaded would look like it was lost.
  if (!ready) return <LoadingNote text="Loading your stats" />;

  const { level, into, toNext } = levelOf(c.points);
  const stats = [
    { label: 'travelled', value: `${c.km > 0 ? c.km.toFixed(1) : 0} km` },
    { label: 'stops and stations', value: String(c.seen.length) },
    { label: c.trips.length === 1 ? 'trip' : 'trips', value: String(c.trips.length) },
  ];

  return (
    <FlatList
      // The gear is taller than the title, and the list would cut its top off.
      style={styles.list}
      data={c.trips}
      keyExtractor={(t, i) => `${t.at}-${i}`}
      renderItem={({ item, index }) => <TripRow trip={item} first={index === 0} />}
      contentContainerStyle={{ paddingTop: OVER, paddingHorizontal: 20, paddingBottom: 24 + insets.bottom }}
      ListHeaderComponent={
        <View>
          <View style={styles.top}>
            <Text accessibilityRole="header" style={[styles.title, { color: p.ink }]}>Me</Text>
            <Press
              onPress={onSettings}
              accessibilityRole="button"
              accessibilityLabel="Settings"
              style={[styles.gear, { backgroundColor: p.panel }]}
            >
              <Icon name="settings" size={21} color={p.ink} />
            </Press>
          </View>
          <View style={styles.profile}>
            <Press sinks onPress={() => setPicking(true)} accessibilityRole="button" accessibilityLabel="Change your emoji">
              <Emoji emoji={emoji} size={76} ground={p.panel} />
              <View style={[styles.edit, { borderColor: p.bg, backgroundColor: p.button }]}>
                <Icon name="edit-2" size={12} color={p.onButton} />
              </View>
            </Press>
            <View style={styles.levelSide}>
              <View style={styles.levelRow}>
                <Text accessibilityRole="header" style={[styles.level, { color: p.ink }]}>Level {level}</Text>
                <Text style={[styles.xp, { color: p.ink }]}>{c.points.toLocaleString('en-SG')} XP</Text>
              </View>
              <View
                accessibilityRole="progressbar"
                accessibilityValue={{ min: 0, max: LEVEL_SIZE, now: into }}
                style={styles.bar}
              >
                <LevelBar share={into / LEVEL_SIZE} color={p.ink} track={p.line} />
              </View>
              <Text style={[styles.soft, { color: p.mute }]}>{toNext} XP to Level {level + 1}</Text>
            </View>
          </View>
          {picking ? <EmojiPicker onClose={donePicking} /> : null}

          <View style={styles.stats}>
            {stats.map((s) => (
              <View key={s.label} accessible>
                <Text style={[styles.statValue, { color: p.ink }]}>{s.value}</Text>
                <Text style={[styles.soft, { color: p.mute }]}>{s.label}</Text>
              </View>
            ))}
          </View>

          <SectionHead title="Trip log" icon="route" style={styles.log} />
        </View>
      }
      ListEmptyComponent={
        <Text style={[styles.empty, { color: p.mute }]}>No trips yet. The bus is waiting 🚌 Finished trips show here, kept on this phone only.</Text>
      }
      ListFooterComponent={
        c.trips.length > 0 ? <Text style={[styles.footer, { color: p.mute }]}>Kept on this phone only.</Text> : undefined
      }
    />
  );
}

function TripRow({ trip, first }: { trip: TripLogEntry; first: boolean }) {
  const p = usePalette();
  const date = new Date(trip.at).toLocaleDateString('en-SG', { day: 'numeric', month: 'short' });
  const how = trip.ride ? ', just a ride' : trip.finished ? '' : ', ended early';
  return (
    <View accessible style={[styles.trip, { borderTopColor: first ? 'transparent' : p.line }]}>
      <View style={styles.tripText}>
        <Text style={[styles.to, { color: p.ink }]}>{trip.to}</Text>
        <Text style={[styles.soft, { color: p.mute }]}>{[...rideLabels(trip.legs), `${trip.km.toFixed(1)} km`].join(', ')}</Text>
        <Text style={[styles.soft, { color: p.mute }]}>{date}{how}</Text>
      </View>
      <Text style={[styles.tripXp, { color: p.ink }]}>{trip.points} XP</Text>
    </View>
  );
}

/** How far the gear reaches above the title. */
const OVER = 3;

const styles = StyleSheet.create({
  list: { marginTop: -OVER },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 },
  title: { fontSize: 32, lineHeight: 38, fontWeight: '700' },
  gear: { width: 44, height: 44, marginVertical: -OVER, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  profile: { flexDirection: 'row', alignItems: 'center', gap: 18 },
  edit: {
    position: 'absolute', right: -4, bottom: -2, width: 28, height: 28, alignItems: 'center', justifyContent: 'center',
    borderRadius: 14, borderWidth: 2,
  },
  levelSide: { flex: 1 },
  levelRow: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 8, alignItems: 'baseline', justifyContent: 'space-between' },
  level: { fontSize: 30, lineHeight: 35, fontWeight: '700' },
  xp: { fontSize: 18, fontWeight: '700' },
  bar: { marginTop: 7, marginBottom: 6 },
  soft: { fontSize: 15 },
  stats: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 20 },
  statValue: { fontSize: 22, lineHeight: 28, fontWeight: '700' },
  // Out to the screen's edges.
  log: { marginTop: 28, marginHorizontal: -20 },
  empty: { paddingTop: 14, fontSize: 16, lineHeight: 22 },
  trip: { ...toEdges, flexDirection: 'row', alignItems: 'center', gap: 16, paddingVertical: 12, borderTopWidth: 1 },
  tripText: { flex: 1, gap: 1 },
  to: { fontSize: 17, fontWeight: '600' },
  tripXp: { fontSize: 16, fontWeight: '700' },
  footer: { paddingTop: 16, fontSize: 14 },
});
