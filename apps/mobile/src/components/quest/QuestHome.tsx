import type { ComponentType, ReactNode } from 'react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  LEVEL_SIZE, inSingapore, levelOf, mergeServices, nearestStops, stations, stopServices, stops, theme, type Collection,
} from '@transport/shared';
import { useArrivals } from '../../hooks/useArrivals';
import { useDeviceLocation } from '../../hooks/useDeviceLocation';
import { useNow } from '../../hooks/useNow';
import { inExpoGo } from '../../lib/expoGo';
import { litStations, litStops, nextGoal, sideQuests, type SideQuest } from '../../lib/questHome';
import { timesGrey } from '../../lib/stopView';
import { AlertBanner } from '../AlertBanner';
import { BusIcon } from '../BusIcon';
import { TrainIcon } from './MapIcons';
import { SideQuests } from './SideQuests';
import type { QuestMapProps } from './QuestMap';

const QuestMap: ComponentType<QuestMapProps> | null = inExpoGo
  ? null
  : // eslint-disable-next-line @typescript-eslint/no-require-imports
    require('./QuestMap').default;

type Props = { collection: Collection; onPlan(): void };

/** The game board: Singapore lit up by the stops collected, what to aim for, and where to start. Dark in both modes. */
export function QuestHome({ collection: c, onPlan }: Props) {
  const insets = useSafeAreaInsets();
  const { device, locate, state, request } = useDeviceLocation();
  // The map fills the screen's top behind the stats, so it must know how much of it they cover.
  const [statsHeight, setStatsHeight] = useState(0);
  const [statsWidth, setStatsWidth] = useState(0);
  const lit = useMemo(() => litStops(c), [c]);
  const trains = useMemo(() => litStations(c), [c]);
  const tip = useTip();
  const goal = nextGoal(c);
  const here = device && inSingapore(device) ? device : null;
  const quests = useSideQuests(here, c.rode);
  const [drawer, setDrawer] = useState(false);
  const closeDrawer = useCallback(() => setDrawer(false), []);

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
          <View style={styles.goalText}>
            <Text style={styles.goalTitle}>{goal.title}</Text>
            <Text style={styles.soft}>{goal.detail}</Text>
          </View>
          {goal.progress !== null ? (
            <View style={styles.bar}>
              <View style={[styles.barFill, { width: `${goal.progress * 100}%` }]} />
            </View>
          ) : null}
        </View>

        <View style={styles.buttons}>
          <Pressable onPress={onPlan} accessibilityRole="button" style={[styles.button, styles.go]}>
            <Text style={styles.goText}>Where to?</Text>
          </Pressable>
          <Pressable
            onPress={() => setDrawer(true)}
            accessibilityRole="button"
            accessibilityLabel={`Side quests, ${quests.length} nearby`}
            style={[styles.button, styles.side]}
          >
            <Text style={styles.sideText}>Side quests</Text>
            {quests.length > 0 ? <Text style={styles.sideCount}>{quests.length}</Text> : null}
          </Pressable>
        </View>
      </View>

      {drawer ? (
        <SideQuests
          quests={quests}
          onClose={closeDrawer}
          emptyNote={
            here ? 'No new buses nearby right now. Check back in a few minutes.'
              : 'Turn on location to find buses near you.'
          }
        />
      ) : null}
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

/** Never-ridden buses at the three closest stops. Times that may be out of date are left out. */
function useSideQuests(from: { lat: number; lng: number } | null, rode: string[]): SideQuest[] {
  const lat = from?.lat;
  const lng = from?.lng;
  const near = useMemo(
    () => (lat !== undefined && lng !== undefined ? nearestStops(stops, { lat, lng }, 3) : []),
    [lat, lng],
  );
  // One hook per stop, always three, so the order of hooks never changes.
  const arrivals = [useArrivals(near[0]?.code), useArrivals(near[1]?.code), useArrivals(near[2]?.code)];
  const now = useNow();
  const listed = near.map((s, i) => {
    const { data, error, lastSuccess } = arrivals[i];
    const live = data && !timesGrey(now, lastSuccess, error);
    return { code: s.code, name: s.name, km: s.km, rows: live ? mergeServices(data.services, stopServices[s.code]) : [] };
  });
  return sideQuests(listed, rode, now);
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
  bar: { height: 5, borderRadius: 2.5, overflow: 'hidden', backgroundColor: d.line },
  barFill: { height: '100%', borderRadius: 4, backgroundColor: theme.accent },
  soft: { color: d.mute, fontSize: 14 },
  map: { flex: 1, minHeight: 180 },
  sheet: { paddingVertical: 14, gap: 14 },
  goal: { marginHorizontal: 16, gap: 8 },
  goalTitle: { color: '#fff', fontSize: 16, fontWeight: '800' },
  goalText: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', columnGap: 12 },
  // The second button is plain text, so the first one leads. Its own height is most of the space around it.
  buttons: { gap: 4, marginHorizontal: 16, marginBottom: -8 },
  button: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: theme.radius },
  go: { minHeight: 54, backgroundColor: theme.accent },
  goText: { color: theme.onAccent, fontSize: 18, fontWeight: '800' },
  side: { minHeight: 44 },
  sideText: { color: '#fff', fontSize: 15, fontWeight: '600' },
  sideCount: { color: d.mute, fontSize: 15, fontWeight: '600', fontVariant: ['tabular-nums'] },
});
