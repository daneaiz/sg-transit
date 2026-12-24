import type { ComponentType, ReactNode } from 'react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  LEVEL_SIZE, inSingapore, levelOf, mergeServices, nearestStops, stations, stopServices, stops, theme, type Collection, type Point,
} from '@transport/shared';
import { useArrivals } from '../../hooks/useArrivals';
import { useDeviceLocation } from '../../hooks/useDeviceLocation';
import { useNow } from '../../hooks/useNow';
import { usePalette } from '../../hooks/usePalette';
import { lastDevicePlace } from '../../lib/deviceLocation';
import { inExpoGo } from '../../lib/expoGo';
import { litStations, litStops, nextGoal, sideQuests, type SideQuest } from '../../lib/questHome';
import { timesGrey } from '../../lib/stopView';
import { AlertBanner } from '../AlertBanner';
import { Button } from '../ui/Button';
import { BusIcon, Icon, TrainIcon } from '../ui/Icons';
import { Text } from '../ui/Text';
import { EarnedNews } from './EarnedNews';
import { SideQuests } from './SideQuests';
import type { QuestMapProps } from './QuestMap';

const QuestMap: ComponentType<QuestMapProps> | null = inExpoGo
  ? null
  : // eslint-disable-next-line @typescript-eslint/no-require-imports
    require('./QuestMap').default;

type Props = {
  collection: Collection;
  onPlan(): void;
  /** Ids of the badges just earned, to say so. */
  earned: string[];
  /** That message was tapped. */
  onEarned(): void;
  /** It has been read. */
  onEarnedGone(): void;
};

/** The game board: Singapore lit up by the stops collected, what to aim for, and where to start. */
export function QuestHome({ collection: c, onPlan, earned, onEarned, onEarnedGone }: Props) {
  const p = usePalette();
  const insets = useSafeAreaInsets();
  const { device, locate, state, request } = useDeviceLocation();
  // The map fills the screen's top behind the stats, so it must know how much of it they cover.
  const [statsHeight, setStatsHeight] = useState(0);
  const [barWidth, setBarWidth] = useState(0);
  const lit = useMemo(() => litStops(c), [c]);
  const trains = useMemo(() => litStations(c), [c]);
  const tip = useTip();
  const goal = nextGoal(c);
  const here = device && inSingapore(device) ? device : null;
  const { quests, looking } = useSideQuests(here, c.rode);
  const sideNote = looking || (device === undefined && state !== 'ask') ? 'Looking…' : !device ? 'Needs location'
    : quests.length > 0 ? `${quests.length} nearby` : 'None nearby';
  const lastPlace = useLastPlace();
  const [drawer, setDrawer] = useState(false);
  const closeDrawer = useCallback(() => setDrawer(false), []);

  return (
    <View style={[styles.screen, { backgroundColor: p.bg }]}>
      {/* The map under the clock is light in both modes. */}
      <StatusBar style="dark" />
      <View style={styles.map}>
        {QuestMap && statsHeight > 0 && (device || lastPlace !== undefined) ? (
          <QuestMap
            lit={lit}
            stations={trains}
            me={device ?? null}
            lastPlace={lastPlace ?? null}
            top={statsHeight}
            location={state}
            onLocate={() => request().then(() => locate())}
          />
        ) : null}
        <View
          pointerEvents="box-none"
          onLayout={(e) => setStatsHeight(e.nativeEvent.layout.height)}
          style={[styles.stats, { paddingTop: insets.top + 8 }]}
        >
          <View onLayout={(e) => setBarWidth(e.nativeEvent.layout.width)} style={styles.statBar}>
            <LevelStat points={c.points} />
            <CountStat count={lit.size} total={stops.length} noun="bus stops" tip={tip} icon={<BusIcon size={20} color={l.ink} />} />
            <CountStat
              count={trains.length}
              total={stations.length}
              noun="train stations"
              tip={tip}
              icon={<TrainIcon size={20} color={l.ink} />}
            />
          </View>
          {tip.open ? (
            <View pointerEvents="none" style={[styles.tip, { top: insets.top + 8 + BAR_HEIGHT + 9 }]}>
              <View style={[styles.tipArrow, { right: barWidth - tip.open.middle - 5 }]} />
              <Text accessibilityLiveRegion="polite" style={styles.tipText}>{tip.open.text}</Text>
            </View>
          ) : null}
        </View>
        {earned.length > 0 ? (
          <View style={[styles.news, { top: insets.top + 8 + BAR_HEIGHT + 10 }]}>
            <EarnedNews badges={earned} onPress={onEarned} onGone={onEarnedGone} />
          </View>
        ) : null}
      </View>

      <View style={[styles.sheet, { backgroundColor: p.bg }]}>
        <AlertBanner />
        <Button label="Where to?" icon="search" onPress={onPlan} />
        <Pressable
          onPress={() => setDrawer(true)}
          accessibilityRole="button"
          accessibilityLabel={`Side quests, ${sideNote}`}
          style={styles.side}
        >
          <Text style={[styles.sideText, { color: p.ink }]}>Side quests</Text>
          <View style={styles.sideEnd}>
            <Text style={[styles.sideCount, { color: p.mute }]}>{sideNote}</Text>
            <View style={styles.sideArrow}><Icon name="chevron-right" size={16} color={p.mute} /></View>
          </View>
        </Pressable>
        <View accessible style={[styles.goal, { borderTopColor: p.line }]}>
          <Icon name="award" color={p.ink} />
          <Text style={[styles.goalText, { color: p.mute }]}>
            {goal.lead} <Text style={[styles.goalName, { color: p.ink }]}>{goal.name}</Text>{goal.rest ? ` ${goal.rest}` : ''}
          </Text>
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
      style={styles.level}
    >
      <View style={styles.levelText}>
        <Text style={styles.statText}>Level {level}</Text>
        <Text style={styles.xp}>{into}/{LEVEL_SIZE} XP</Text>
      </View>
      <View style={styles.bar}>
        <View style={[styles.barFill, { width: `${(into / LEVEL_SIZE) * 100}%` }]} />
      </View>
    </View>
  );
}

const LAST_PLACE_MS = 500;

/** Where the phone last was, for the map to open on. undefined until known, for half a second at most. */
function useLastPlace(): Point | null | undefined {
  const [place, setPlace] = useState<Point | null>();
  useEffect(() => {
    const settle = (at: Point | null) => setPlace((was) => (was === undefined ? at : was));
    const id = setTimeout(() => settle(null), LAST_PLACE_MS);
    void lastDevicePlace().then(settle);
    return () => clearTimeout(id);
  }, []);
  return place;
}

const TIP_MS = 3000;

type Tip = { noun: string; text: string; /** The middle of its stat, from the left of the bar. */ middle: number };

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

/** How many of something are lit; a tap says out of how many. */
function CountStat({ count, total, noun, tip, icon }: {
  count: number; total: number; noun: string; tip: ReturnType<typeof useTip>; icon: ReactNode;
}) {
  const [middle, setMiddle] = useState(0);
  const text = `${count.toLocaleString('en-SG')}/${total.toLocaleString('en-SG')} ${noun}`;
  return (
    <Pressable
      onLayout={(e) => setMiddle(e.nativeEvent.layout.x + e.nativeEvent.layout.width / 2)}
      onPress={() => tip.toggle({ noun, text, middle })}
      accessibilityRole="button"
      accessibilityLabel={`${count} of ${total} ${noun} lit`}
      style={styles.count}
    >
      {icon}
      <Text style={styles.statText}>{count.toLocaleString('en-SG')}</Text>
    </Pressable>
  );
}

/** Never-ridden buses at the three closest stops. Times that may be out of date are left out. */
function useSideQuests(from: { lat: number; lng: number } | null, rode: string[]): { quests: SideQuest[]; looking: boolean } {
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
  const looking = near.length > 0 && arrivals.every((a) => !a.data && !a.error);
  return { quests: sideQuests(listed, rode, now), looking };
}

const BAR_HEIGHT = 60;
const EDGE = 16;

const l = theme.light;
const styles = StyleSheet.create({
  screen: { flex: 1 },
  map: { flex: 1, minHeight: 180, backgroundColor: theme.map.ground },
  // Floating on the map, below the clock. Light in both modes, like the map.
  stats: { position: 'absolute', left: 0, right: 0, top: 0, paddingHorizontal: EDGE, paddingBottom: 4 },
  statBar: {
    flexDirection: 'row', alignItems: 'center', height: BAR_HEIGHT, paddingLeft: 16, paddingRight: 4,
    borderRadius: theme.radius, backgroundColor: l.bg, boxShadow: `0 1px 0 ${l.edge}`,
  },
  statText: { color: l.ink, fontSize: 17, fontWeight: '700', fontVariant: ['tabular-nums'] },
  level: { flex: 1, gap: 6, paddingRight: 18 },
  levelText: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  xp: { color: l.mute, fontSize: 14, fontWeight: '500', fontVariant: ['tabular-nums'] },
  bar: { height: 5, borderRadius: 3, overflow: 'hidden', backgroundColor: l.line },
  barFill: { height: '100%', borderRadius: 3, backgroundColor: l.ink },
  count: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 44, paddingHorizontal: 12, borderLeftWidth: 1, borderLeftColor: l.line },
  tip: { position: 'absolute', right: EDGE, paddingHorizontal: 12, paddingVertical: 9, borderRadius: 6, backgroundColor: l.ink },
  tipArrow: { position: 'absolute', top: -4, width: 10, height: 10, backgroundColor: l.ink, transform: [{ rotate: '45deg' }] },
  tipText: { color: '#fff', fontSize: 15, fontWeight: '600', fontVariant: ['tabular-nums'] },
  // Its rounded top overlaps the map.
  sheet: { marginTop: -16, paddingHorizontal: EDGE, paddingTop: 20, borderTopLeftRadius: 16, borderTopRightRadius: 16 },
  side: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 50, marginVertical: 8 },
  sideText: { fontSize: 17, fontWeight: '600' },
  sideCount: { fontSize: 17, fontWeight: '500', fontVariant: ['tabular-nums'] },
  sideEnd: { flexDirection: 'row', alignItems: 'center', gap: 4, marginRight: -4 },
  sideArrow: { opacity: 0.55 },
  goal: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingTop: 14, paddingBottom: 16, borderTopWidth: 1 },
  goalText: { flex: 1, fontSize: 16, lineHeight: 21 },
  news: { position: 'absolute', left: EDGE, right: EDGE },
  goalName: { fontWeight: '600' },
});
