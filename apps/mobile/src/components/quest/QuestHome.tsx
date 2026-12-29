import type { ComponentType, ReactNode } from 'react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  LEVEL_SIZE, inSingapore, levelOf, mergeServices, nearestStops, stations, stopServices, stops, theme, type Collection, type Point,
} from '@transport/shared';
import { useArrivals } from '../../hooks/useArrivals';
import { useDeviceLocation } from '../../hooks/useDeviceLocation';
import { useEmoji } from '../../hooks/useEmoji';
import { useNotice } from '../../hooks/useNotice';
import { useNow } from '../../hooks/useNow';
import { useMapLook } from '../../hooks/useMapLook';
import { usePalette } from '../../hooks/usePalette';
import { changeSettings, useSettings } from '../../hooks/useSettings';
import { lastDevicePlace } from '../../lib/deviceLocation';
import { inExpoGo } from '../../lib/expoGo';
import { litStations, litStops, nextGoal, shortCount, sideQuestNotes, sideQuests, type SideQuest } from '../../lib/questHome';
import { timesGrey, timesMissing } from '../../lib/stopView';
import { AlertBanner } from '../AlertBanner';
import { GoalText } from '../GoalText';
import { NoticeBanner } from '../NoticeBanner';
import { Reveal } from '../ui/Appear';
import { Button } from '../ui/Button';
import { Emoji } from '../ui/Emoji';
import { Fold } from '../ui/Fold';
import { BusIcon, Icon, StickerIcon, TrainIcon } from '../ui/Icons';
import { LoadingDots } from '../ui/Loading';
import { Press } from '../ui/Press';
import { LevelBar } from '../ui/Progress';
import { Text } from '../ui/Text';
import { HomeTip, TIP_LEFT } from '../welcome/HomeTip';
import { LevelNews } from './LevelNews';
import { Liner } from './Liner';
import { BAR, SHEET } from './MapControls';
import { SideQuests } from './SideQuests';
import type { QuestMapProps } from './QuestMap';

const QuestMap: ComponentType<QuestMapProps> | null = inExpoGo
  ? null
  : // eslint-disable-next-line @typescript-eslint/no-require-imports
    require('./QuestMap').default;

type Props = {
  collection: Collection;
  onPlan(): void;
  /** The level was tapped. */
  onProfile(): void;
  /** The level the last trip reached, to say so; null once said. */
  newLevel: number | null;
  /** That message was tapped. */
  onNewLevel(): void;
  /** It has been read. */
  onNewLevelGone(): void;
  /** They have just come from the welcome story. */
  fresh: boolean;
  /** Its last word, on where to begin, was tapped away. */
  onSettled(): void;
};

/** The game board: Singapore lit up by the stops collected, what to aim for, and where to start. */
export function QuestHome({ collection: c, onPlan, onProfile, newLevel, onNewLevel, onNewLevelGone, fresh, onSettled }: Props) {
  const p = usePalette();
  const { colors } = useMapLook();
  const insets = useSafeAreaInsets();
  const narrow = useWindowDimensions().width < NARROW;
  const { device, locate, state, request } = useDeviceLocation();
  // The map fills the screen's top behind the stats, so it must know how much of it they cover.
  const [statsHeight, setStatsHeight] = useState(0);
  const [barWidth, setBarWidth] = useState(0);
  const lit = useMemo(() => litStops(c), [c]);
  const trains = useMemo(() => litStations(c), [c]);
  const tip = useTip();
  const goal = nextGoal(c);
  const { hiddenGoals } = useSettings();
  const goalShown = !hiddenGoals.includes(goal.key);
  const here = device && inSingapore(device) ? device : null;
  const { quests, looking, unavailable } = useSideQuests(here, c.rode);
  const searching = looking || (device === undefined && state !== 'ask');
  const notes = sideQuestNotes({
    count: quests.length, looking: searching, located: !!device, unavailable,
  });
  const lastPlace = useLastPlace();
  const off = state === 'ask' || state === 'denied';
  const [drawer, setDrawer] = useState(false);
  const closeDrawer = useCallback(() => setDrawer(false), []);

  return (
    <View style={[styles.screen, { backgroundColor: p.bg }]}>
      <View style={[styles.map, { backgroundColor: colors.ground }]}>
        {QuestMap && statsHeight > 0 && (device || lastPlace !== undefined) ? (
          <QuestMap
            lit={lit}
            stations={trains}
            me={device ?? null}
            lastPlace={lastPlace ?? null}
            top={statsHeight}
            location={state}
            onLocate={() => request().then(() => locate())}
            creditLeft={fresh ? TIP_LEFT : undefined}
          />
        ) : null}
        <View
          pointerEvents="box-none"
          onLayout={(e) => setStatsHeight(e.nativeEvent.layout.height)}
          style={[styles.stats, { paddingTop: insets.top + 8 }]}
        >
          <View onLayout={(e) => setBarWidth(e.nativeEvent.layout.width)} style={[styles.statBar, { backgroundColor: p.bg, boxShadow: `0 1px 0 ${p.edge}` }]}>
            <LevelStat points={c.points} narrow={narrow} onPress={onProfile} />
            <CountStat
              count={lit.size}
              total={stops.length}
              noun="bus stops"
              tip={tip}
              narrow={narrow}
              icon={<BusIcon size={20} color={p.ink} />}
            />
            <CountStat
              count={trains.length}
              total={stations.length}
              noun="train stations"
              tip={tip}
              narrow={narrow}
              icon={<TrainIcon size={20} color={p.ink} />}
            />
          </View>
          <Reveal pointerEvents="none" from={-6} style={[styles.tipPlace, { top: insets.top + 8 + BAR_HEIGHT + 9 }]}>{tip.open ? (
            <View style={[styles.tip, { backgroundColor: p.button }]}>
              <View style={[styles.tipArrow, { right: barWidth - tip.open.middle - 5, backgroundColor: p.button }]} />
              <Text accessibilityLiveRegion="polite" style={[styles.tipText, { color: p.onButton }]}>{tip.open.text}</Text>
            </View>
          ) : null}</Reveal>
        </View>
        {newLevel !== null ? (
          <View style={[styles.news, { top: insets.top + 8 + BAR_HEIGHT + 10 }]}>
            <LevelNews level={newLevel} points={c.points} onPress={onNewLevel} onGone={onNewLevelGone} />
          </View>
        ) : null}
        <HomeTip shown={fresh && state !== 'unknown'} off={off} bottom={SHEET + (off ? BAR : 0) - 3} onClose={onSettled} />
      </View>

      <View style={[styles.sheet, { backgroundColor: p.bg }]}>
        <AlertBanner />
        <NoticeBanner />
        <Button label="Where to?" icon="search" onPress={onPlan} after={<Liner />} />
        <Press
          onPress={() => setDrawer(true)}
          accessibilityRole="button"
          accessibilityLabel={`Side quests, ${notes.side}`}
          style={styles.side}
        >
          <Text style={[styles.sideText, { color: p.ink }]}>Side quests</Text>
          <View style={styles.sideEnd}>
            {searching ? <View style={styles.sideDots}><LoadingDots /></View> : null}
            <Text style={[styles.sideCount, { color: p.mute }]}>{notes.side}</Text>
            <View style={styles.sideArrow}><Icon name="chevron-right" size={16} color={p.mute} /></View>
          </View>
        </Press>
        <View style={styles.goalPlace}>
          <Fold already={goalShown}>{goalShown ? (
            <View style={[styles.goal, { borderTopColor: p.line }]}>
              <View accessible style={styles.goalWords}>
                {goal.rest
                  ? <StickerIcon color={p.ink} />
                  : <Icon name="award" color={p.ink} />}
                <GoalText goal={goal} />
              </View>
              <Press
                onPress={() => changeSettings({ hiddenGoals: [...hiddenGoals, goal.key] })}
                accessibilityRole="button"
                accessibilityLabel="Hide this"
                accessibilityHint="Stickers still shows it"
                style={styles.goalHide}
              >
                <Icon name="x" size={18} color={p.mute} />
              </Press>
            </View>
          ) : null}</Fold>
        </View>
      </View>

      {drawer ? (
        <SideQuests
          quests={quests}
          onClose={closeDrawer}
          emptyNote={notes.empty}
        />
      ) : null}
    </View>
  );
}

/** Narrower than this, the stats are drawn tighter: a level, thousands of stops and the stations would not fit. */
const NARROW = 375;

/** The rider's emoji with their level on it, and the XP earned towards the next one. A tap opens Me. */
function LevelStat({ points, narrow, onPress }: { points: number; narrow: boolean; onPress(): void }) {
  const p = usePalette();
  const { level, into, toNext } = levelOf(points);
  const emoji = useEmoji();
  return (
    <Press
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Level ${level}, ${points} XP. ${toNext} XP to level ${level + 1}`}
      accessibilityHint="Opens Me"
      style={styles.level}
    >
      <View>
        <Emoji emoji={emoji} size={42} ground={p.panel} />
        <View style={[styles.levelBadge, { borderColor: p.bg, backgroundColor: p.ink }]}>
          <Text allowFontScaling={false} style={[styles.levelText, { color: p.bg }]}>{level}</Text>
        </View>
      </View>
      <View style={styles.progress}>
        <Text style={[styles.xp, { color: p.mute }]} numberOfLines={1}>{narrow ? into : `${into}/${LEVEL_SIZE}`} XP</Text>
        <LevelBar share={into / LEVEL_SIZE} color={p.ink} track={p.line} />
      </View>
    </Press>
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
function CountStat({ count, total, noun, tip, narrow, icon }: {
  count: number; total: number; noun: string; tip: ReturnType<typeof useTip>; narrow: boolean; icon: ReactNode;
}) {
  const p = usePalette();
  const [middle, setMiddle] = useState(0);
  const text = `${count.toLocaleString('en-SG')}/${total.toLocaleString('en-SG')} ${noun}`;
  return (
    <Press
      onLayout={(e) => setMiddle(e.nativeEvent.layout.x + e.nativeEvent.layout.width / 2)}
      onPress={() => tip.toggle({ noun, text, middle })}
      accessibilityRole="button"
      accessibilityLabel={`${count} of ${total} ${noun} lit`}
      style={[styles.count, { borderLeftColor: p.line }, narrow && styles.countNarrow]}
    >
      {icon}
      <Text style={[styles.statText, { color: p.ink }]}>{narrow ? shortCount(count) : count.toLocaleString('en-SG')}</Text>
    </Press>
  );
}

/** Never-ridden buses at the three closest stops. Times that may be out of date are left out. */
function useSideQuests(from: { lat: number; lng: number } | null, rode: string[]): {
  quests: SideQuest[]; looking: boolean; /** No stop nearby has times. */ unavailable: boolean;
} {
  const lat = from?.lat;
  const lng = from?.lng;
  const near = useMemo(
    () => (lat !== undefined && lng !== undefined ? nearestStops(stops, { lat, lng }, 3) : []),
    [lat, lng],
  );
  // One hook per stop, always three, so the order of hooks never changes.
  const arrivals = [useArrivals(near[0]?.code), useArrivals(near[1]?.code), useArrivals(near[2]?.code)];
  const now = useNow();
  const maintenance = useNotice(now)?.on ?? false;
  const listed = near.map((s, i) => {
    const { data, error, lastSuccess } = arrivals[i];
    const live = data && !timesGrey(now, lastSuccess, error);
    return { code: s.code, name: s.name, km: s.km, rows: live ? mergeServices(data.services, stopServices[s.code]) : [] };
  });
  const looking = near.length > 0 && arrivals.every((a) => !a.data && !a.error);
  const unavailable = near.length > 0 && !looking && near.every((s, i) => (
    !!arrivals[i].error || timesMissing(arrivals[i], stopServices[s.code], now, maintenance)
  ));
  return { quests: sideQuests(listed, rode, now), looking, unavailable };
}

const BAR_HEIGHT = 60;
const EDGE = 16;

const styles = StyleSheet.create({
  screen: { flex: 1 },
  map: { flex: 1, minHeight: 180 },
  // Floating on the map, below the clock.
  stats: { position: 'absolute', left: 0, right: 0, top: 0, paddingHorizontal: EDGE, paddingBottom: 4 },
  statBar: {
    flexDirection: 'row', alignItems: 'center', height: BAR_HEIGHT, paddingLeft: 10, paddingRight: 4,
    borderRadius: theme.radius,
  },
  statText: { fontSize: 17, fontWeight: '700', fontVariant: ['tabular-nums'] },
  level: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 15, height: 44, paddingRight: 16 },
  levelBadge: {
    position: 'absolute', right: -5, bottom: -4, minWidth: 20, height: 20, paddingHorizontal: 4, alignItems: 'center',
    justifyContent: 'center', borderRadius: 10, borderWidth: 2,
  },
  levelText: { fontSize: 12, lineHeight: 15, fontWeight: '700' },
  progress: { flex: 1, gap: 6 },
  xp: { fontSize: 14, fontWeight: '500', fontVariant: ['tabular-nums'] },
  count: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 44, paddingHorizontal: 12, borderLeftWidth: 1 },
  countNarrow: { paddingHorizontal: 8 },
  tipPlace: { position: 'absolute', right: EDGE },
  tip: { paddingHorizontal: 12, paddingVertical: 9, borderRadius: 6 },
  tipArrow: { position: 'absolute', top: -4, width: 10, height: 10, transform: [{ rotate: '45deg' }] },
  tipText: { fontSize: 15, fontWeight: '600', fontVariant: ['tabular-nums'] },
  // Its rounded top overlaps the map.
  sheet: { marginTop: -16, paddingHorizontal: EDGE, paddingTop: 20, borderTopLeftRadius: 16, borderTopRightRadius: 16 },
  side: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, minHeight: 50, marginVertical: 8 },
  sideText: { fontSize: 17, fontWeight: '600' },
  sideCount: { flexShrink: 1, fontSize: 17, textAlign: 'right', fontWeight: '500', fontVariant: ['tabular-nums'] },
  sideEnd: { flexShrink: 1, flexDirection: 'row', alignItems: 'center', gap: 4, marginRight: -4 },
  sideDots: { marginRight: 5 },
  sideArrow: { opacity: 0.55 },
  goalPlace: { marginHorizontal: -EDGE },
  goal: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingLeft: EDGE, paddingRight: 3, borderTopWidth: 1 },
  goalWords: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6, paddingTop: 14, paddingBottom: 16 },
  // Its cross ends in line with the arrow above.
  goalHide: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  news: { position: 'absolute', left: EDGE, right: EDGE },
});
