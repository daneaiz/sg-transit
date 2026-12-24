import { router } from 'expo-router';
import type { ComponentType } from 'react';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  LEVEL_SIZE, POINTS, inSingapore, levelOf, mergeServices, nearestStops, stopServices, stops, theme, type Collection,
} from '@transport/shared';
import { useArrivals } from '../../hooks/useArrivals';
import { useDeviceLocation } from '../../hooks/useDeviceLocation';
import { useNow } from '../../hooks/useNow';
import { usePinList } from '../../hooks/usePins';
import { inExpoGo } from '../../lib/expoGo';
import { isPinned } from '../../lib/pins';
import { litStations, litStops, nextGoal, questBuses, type QuestBus } from '../../lib/questHome';
import { openRide } from '../../lib/openRide';
import { timesGrey } from '../../lib/stopView';
import { AlertBanner } from '../AlertBanner';
import { PinIcon } from '../PinIcon';
import type { QuestMapProps } from './QuestMap';

const QuestMap: ComponentType<QuestMapProps> | null = inExpoGo
  ? null
  : // eslint-disable-next-line @typescript-eslint/no-require-imports
    require('./QuestMap').default;

type Props = { collection: Collection; onPlan(): void; onSample(): void };

/** The game board: Singapore lit up by the stops collected, what to aim for, and where to start. Dark in both modes. */
export function QuestHome({ collection: c, onPlan, onSample }: Props) {
  const insets = useSafeAreaInsets();
  const { device } = useDeviceLocation();
  // The map runs up behind the level, so it must know how much of its top is covered.
  const [headerHeight, setHeaderHeight] = useState(0);
  const lit = useMemo(() => litStops(c), [c]);
  const trains = useMemo(() => litStations(c), [c]);
  const goal = nextGoal(c);
  const buses = useQuestBuses(device && inSingapore(device) ? device : null, c.rode);
  const newPlayer = c.trips.length === 0;

  return (
    <View style={styles.screen}>
      <View style={styles.map}>
        {QuestMap && headerHeight > 0 ? (
          <QuestMap lit={lit} stations={trains} me={device ?? null} top={headerHeight} />
        ) : null}
        <View
          pointerEvents="none"
          onLayout={(e) => setHeaderHeight(e.nativeEvent.layout.height)}
          style={[styles.header, { paddingTop: insets.top + 10 }]}
        >
          <LevelBar points={c.points} />
        </View>
        <View pointerEvents="none" accessible style={styles.caption}>
          {lit.size > 0 ? (
            <>
              <Text style={styles.count}>{lit.size.toLocaleString('en-SG')}</Text>
              <Text style={styles.captionText}>of {stops.length.toLocaleString('en-SG')} stops lit</Text>
            </>
          ) : (
            <>
              <Text style={styles.count}>{stops.length.toLocaleString('en-SG')}</Text>
              <Text style={styles.captionText}>stops to light up</Text>
            </>
          )}
          {trains.length > 0 ? (
            <Text style={styles.captionText}>{trains.length} train station{trains.length === 1 ? '' : 's'}</Text>
          ) : null}
        </View>
      </View>

      <View style={styles.sheet}>
        <AlertBanner />
        <View accessible style={styles.goal}>
          <Text style={styles.goalTitle}>{goal.title}</Text>
          <Text style={styles.soft}>{goal.detail}</Text>
          {goal.progress !== null ? (
            <View style={styles.bar}>
              <View style={[styles.barFill, { width: `${goal.progress * 100}%` }]} />
            </View>
          ) : null}
        </View>

        {buses.length > 0 ? (
          <View style={styles.nearby}>
            <Text accessibilityRole="header" style={styles.heading}>
              {buses.some((b) => b.isNew) ? 'Buses to try nearby' : 'Your buses nearby'}
            </Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.buses}>
              {buses.map((b) => <BusChip key={b.key} bus={b} />)}
            </ScrollView>
          </View>
        ) : null}

        <Pressable onPress={onPlan} accessibilityRole="button" style={styles.go}>
          <Text style={styles.goText}>Where to?</Text>
        </Pressable>
        {newPlayer ? (
          <Pressable onPress={onSample} accessibilityRole="button" style={styles.sample}>
            <Text style={styles.sampleText}>Try a sample trip first</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

/** The level, and how far it is to the next one. */
function LevelBar({ points }: { points: number }) {
  const { level, into, toNext } = levelOf(points);
  return (
    <View
      accessible
      accessibilityRole="header"
      accessibilityLabel={`Level ${level}, ${points} XP. ${toNext} XP to level ${level + 1}`}
      style={styles.levelRow}
    >
      <View style={styles.badge}>
        <Text style={styles.badgeLabel}>LEVEL</Text>
        <Text style={styles.badgeNumber} numberOfLines={1} adjustsFontSizeToFit>{level}</Text>
      </View>
      <View style={styles.progress}>
        <View style={styles.progressText}>
          <Text style={styles.xp}>{points > 0 ? `${points.toLocaleString('en-SG')} XP` : 'Earn your first XP'}</Text>
          <Text style={styles.toNext}>{toNext} to level {level + 1}</Text>
        </View>
        <View style={styles.levelBar}>
          <View style={[styles.levelFill, { width: `${(into / LEVEL_SIZE) * 100}%` }]} />
        </View>
      </View>
    </View>
  );
}

function BusChip({ bus }: { bus: QuestBus }) {
  const time = bus.minutes <= 1 ? 'Arr' : `${bus.minutes} min`;
  const arriving = time === 'Arr';
  const ink = arriving ? theme.onAccent : '#fff';
  return (
    <Pressable
      onPress={() => openRide(bus.stop, bus)}
      accessibilityRole="button"
      accessibilityLabel={
        `${bus.pinned ? 'Pinned bus' : 'Bus'} ${bus.service}, ${arriving ? 'arriving' : time}, at ${bus.stopName}` +
        (bus.isNew ? `. First ride earns ${POINTS.firstRide} XP` : '')
      }
      style={[styles.chip, arriving && { backgroundColor: theme.arriving }]}
    >
      <View style={styles.chipTop}>
        {bus.pinned ? <PinIcon color={ink} filled /> : null}
        <Text style={[styles.service, { color: ink }]}>{bus.service}</Text>
        <Text style={[styles.time, { color: ink }]}>{time}</Text>
      </View>
      {bus.isNew ? (
        <Text style={[styles.reward, arriving && { color: ink }]}>First ride +{POINTS.firstRide} XP</Text>
      ) : null}
      <Text style={[styles.place, arriving && { color: ink }]} numberOfLines={1}>{bus.stopName}</Text>
    </Pressable>
  );
}

/** Pinned and never-ridden buses at the three closest stops. Times that may be out of date are left out. */
function useQuestBuses(from: { lat: number; lng: number } | null, rode: string[]): QuestBus[] {
  const lat = from?.lat;
  const lng = from?.lng;
  const near = useMemo(
    () => (lat !== undefined && lng !== undefined ? nearestStops(stops, { lat, lng }, 3) : []),
    [lat, lng],
  );
  // One hook per stop, always three, so the order of hooks never changes.
  const arrivals = [useArrivals(near[0]?.code), useArrivals(near[1]?.code), useArrivals(near[2]?.code)];
  const now = useNow();
  const pins = usePinList();
  const listed = near.map((s, i) => {
    const { data, error, lastSuccess } = arrivals[i];
    const live = data && !timesGrey(now, lastSuccess, error);
    return { code: s.code, name: s.name, km: s.km, rows: live ? mergeServices(data.services, stopServices[s.code]) : [] };
  });
  return questBuses(listed, rode, (s, row) => isPinned(pins, s.code, row, s.rows), now);
}

const d = theme.dark;
const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: theme.light.top },
  // Solid behind the clock and the level, then fades into the map.
  header: {
    position: 'absolute', left: 0, right: 0, top: 0, paddingHorizontal: 16, paddingBottom: 36,
    backgroundImage: `linear-gradient(to bottom, ${theme.light.top} 65%, ${theme.light.top}00)`,
  },
  levelRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  badge: {
    width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center',
    backgroundColor: theme.accent,
  },
  badgeLabel: { color: theme.onAccent, fontSize: 9, lineHeight: 11, fontWeight: '800', letterSpacing: 0.5 },
  badgeNumber: { color: theme.onAccent, fontSize: 26, lineHeight: 28, fontWeight: '800', paddingHorizontal: 6 },
  progress: { flex: 1, gap: 8 },
  progressText: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', columnGap: 8 },
  xp: { color: '#fff', fontSize: 20, fontWeight: '800' },
  toNext: { color: d.mute, fontSize: 14, fontWeight: '600' },
  levelBar: { height: 12, borderRadius: 6, overflow: 'hidden', backgroundColor: d.line },
  levelFill: { height: '100%', borderRadius: 6, backgroundColor: theme.accent },
  bar: { height: 8, borderRadius: 4, overflow: 'hidden', backgroundColor: d.line },
  barFill: { height: '100%', borderRadius: 4, backgroundColor: theme.accent },
  soft: { color: d.mute, fontSize: 14 },
  map: { flex: 1, minHeight: 180 },
  // Level with the map's buttons, and backed like them: zoomed in, there are place names behind it.
  caption: {
    position: 'absolute', left: 12, bottom: 28, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 12,
    backgroundColor: `${theme.light.top}d9`,
  },
  captionText: { color: '#fff', fontSize: 14, fontWeight: '600' },
  count: { color: theme.accent, fontSize: 34, lineHeight: 38, fontWeight: '800' },
  sheet: { paddingVertical: 14, gap: 14 },
  goal: { marginHorizontal: 16, gap: 6 },
  goalTitle: { color: '#fff', fontSize: 18, fontWeight: '800' },
  nearby: { gap: 8 },
  heading: { paddingHorizontal: 16, color: '#fff', fontSize: 15, fontWeight: '700' },
  buses: { gap: 8, paddingHorizontal: 16 },
  chip: { width: 176, gap: 2, padding: 10, borderRadius: theme.radius, backgroundColor: d.panel },
  chipTop: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  service: { fontSize: 18, fontWeight: '800' },
  time: { flex: 1, textAlign: 'right', fontSize: 14, fontWeight: '600' },
  reward: { color: theme.accent, fontSize: 13, fontWeight: '700' },
  place: { color: d.mute, fontSize: 12 },
  go: { marginHorizontal: 16, minHeight: 56, justifyContent: 'center', alignItems: 'center', borderRadius: theme.radius, backgroundColor: theme.accent },
  goText: { color: theme.onAccent, fontSize: 19, fontWeight: '800' },
  sample: { minHeight: 44, alignItems: 'center', justifyContent: 'center', marginVertical: -8 },
  sampleText: { color: '#fff', fontSize: 15, fontWeight: '600', textDecorationLine: 'underline' },
});
