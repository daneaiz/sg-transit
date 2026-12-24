import { router } from 'expo-router';
import type { ComponentType, ReactNode } from 'react';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  LEVEL_SIZE, POINTS, inSingapore, levelOf, mergeServices, nearestStops, stations, stopServices, stops, theme, type Collection,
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
import { BusIcon } from '../BusIcon';
import { PinIcon } from '../PinIcon';
import { TrainIcon } from './MapIcons';
import type { QuestMapProps } from './QuestMap';

const QuestMap: ComponentType<QuestMapProps> | null = inExpoGo
  ? null
  : // eslint-disable-next-line @typescript-eslint/no-require-imports
    require('./QuestMap').default;

type Props = { collection: Collection; onPlan(): void; onSample(): void };

/** The game board: Singapore lit up by the stops collected, what to aim for, and where to start. Dark in both modes. */
export function QuestHome({ collection: c, onPlan, onSample }: Props) {
  const insets = useSafeAreaInsets();
  const { device, locate, state, request } = useDeviceLocation();
  // The map fills the screen's top behind the stats, so it must know how much of it they cover.
  const [statsHeight, setStatsHeight] = useState(0);
  const [statsWidth, setStatsWidth] = useState(0);
  const lit = useMemo(() => litStops(c), [c]);
  const trains = useMemo(() => litStations(c), [c]);
  const tip = useTip();
  const goal = nextGoal(c);
  const buses = useQuestBuses(device && inSingapore(device) ? device : null, c.rode);
  const newPlayer = c.trips.length === 0;

  return (
    <View style={styles.screen}>
      <View style={styles.map}>
        {QuestMap && statsHeight > 0 ? (
          <QuestMap
            lit={lit}
            stations={trains}
            me={device ?? null}
            top={statsHeight}
            location={state}
            onLocate={() => request().then(() => locate())}
          />
        ) : null}
        <View
          pointerEvents="box-none"
          onLayout={(e) => {
            setStatsHeight(e.nativeEvent.layout.height);
            setStatsWidth(e.nativeEvent.layout.width);
          }}
          style={[styles.stats, { paddingTop: insets.top + 8 }]}
        >
          <LevelStat points={c.points} />
          <CountStat
            count={lit.size}
            total={stops.length}
            noun="bus stops"
            tip={tip}
            icon={(color) => <View style={styles.busIcon}><BusIcon type="SD" color={color} windows={d.panel} /></View>}
          />
          <CountStat
            count={trains.length}
            total={stations.length}
            noun="train stations"
            tip={tip}
            icon={(color) => <TrainIcon color={color} windows={d.panel} />}
          />
          {tip.open ? (
            <View pointerEvents="none" style={[styles.tip, { top: insets.top + 8 + STAT_HEIGHT + 9 }]}>
              <View style={[styles.tipArrow, { right: statsWidth - tip.open.middle - EDGE - 5 }]} />
              <Text accessibilityLiveRegion="polite" style={styles.tipText}>{tip.open.text}</Text>
            </View>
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

/** The level, and the XP earned towards the next one. */
function LevelStat({ points }: { points: number }) {
  const { level, into, toNext } = levelOf(points);
  return (
    <View
      accessible
      accessibilityRole="header"
      accessibilityLabel={`Level ${level}, ${points} XP. ${toNext} XP to level ${level + 1}`}
      style={[styles.stat, styles.levelStat]}
    >
      <View style={styles.levelText}>
        <Text style={styles.statText}>Level {level}</Text>
        <Text style={styles.xp}>{into}/{LEVEL_SIZE} XP</Text>
      </View>
      <View style={styles.levelBar}>
        <View style={[styles.levelFill, { width: `${(into / LEVEL_SIZE) * 100}%` }]} />
      </View>
    </View>
  );
}

const TIP_MS = 3000;

type Tip = { noun: string; text: string; /** The middle of its stat, from the left of the row. */ middle: number };

/** The note under a stat: one at a time, gone after a moment or a second tap. */
function useTip() {
  const [open, setOpen] = useState<Tip | null>(null);
  useEffect(() => {
    if (!open) return;
    const id = setTimeout(() => setOpen(null), TIP_MS);
    return () => clearTimeout(id);
  }, [open]);
  return { open, toggle: (tip: Tip) => setOpen((was) => (was?.noun === tip.noun ? null : tip)) };
}

/** How many of something are lit; a tap says out of how many. Its icon lights up with the first. */
function CountStat({ count, total, noun, tip, icon }: {
  count: number; total: number; noun: string; tip: ReturnType<typeof useTip>; icon(color: string): ReactNode;
}) {
  const [middle, setMiddle] = useState(0);
  const text = `${count.toLocaleString('en-SG')}/${total.toLocaleString('en-SG')} ${noun}`;
  return (
    <Pressable
      onLayout={(e) => setMiddle(e.nativeEvent.layout.x + e.nativeEvent.layout.width / 2)}
      onPress={() => tip.toggle({ noun, text, middle })}
      accessibilityRole="button"
      accessibilityLabel={`${count} of ${total} ${noun} lit`}
      style={[styles.stat, styles.countStat]}
    >
      {icon(count > 0 ? theme.accent : d.mute)}
      <Text style={styles.statText}>{count.toLocaleString('en-SG')}</Text>
    </Pressable>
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

const STAT_HEIGHT = 44;
/** From the stats to the sides of the screen. */
const EDGE = 12;

const d = theme.dark;
const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: theme.light.top },
  // Floating on the map, below the clock.
  stats: { position: 'absolute', left: 0, right: 0, top: 0, flexDirection: 'row', gap: 8, paddingHorizontal: EDGE, paddingBottom: 4 },
  stat: {
    height: STAT_HEIGHT, borderRadius: 12, paddingHorizontal: 11, justifyContent: 'center',
    backgroundColor: d.panel, borderWidth: 1, borderColor: d.line,
  },
  statText: { color: '#fff', fontSize: 16, fontWeight: '800', fontVariant: ['tabular-nums'] },
  tip: { position: 'absolute', right: EDGE, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8, backgroundColor: '#fff' },
  tipArrow: { position: 'absolute', top: -4, width: 10, height: 10, backgroundColor: '#fff', transform: [{ rotate: '45deg' }] },
  tipText: { color: theme.light.ink, fontSize: 14, fontWeight: '700', fontVariant: ['tabular-nums'] },
  // The icon leaves room above for a second deck.
  busIcon: { marginTop: -7 },
  levelStat: { flex: 1, gap: 5 },
  levelText: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  xp: { color: d.mute, fontSize: 12, fontWeight: '600', fontVariant: ['tabular-nums'] },
  levelBar: { height: 5, borderRadius: 2.5, overflow: 'hidden', backgroundColor: '#5a5b67' },
  levelFill: { height: '100%', borderRadius: 2.5, backgroundColor: theme.accent },
  countStat: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  bar: { height: 8, borderRadius: 4, overflow: 'hidden', backgroundColor: d.line },
  barFill: { height: '100%', borderRadius: 4, backgroundColor: theme.accent },
  soft: { color: d.mute, fontSize: 14 },
  map: { flex: 1, minHeight: 180 },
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
