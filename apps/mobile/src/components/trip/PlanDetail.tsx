import { useState, type ComponentType, type ReactNode } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { mergeServices, stopServices, stops, type planReward, type PlaceResult, type TripPlan } from '@transport/shared';
import { useArrivals } from '../../hooks/useArrivals';
import { useNotice } from '../../hooks/useNotice';
import { useNow } from '../../hooks/useNow';
import { usePalette } from '../../hooks/usePalette';
import { putTrip, savedText, savedTrips, toggleTrip, useSavedList } from '../../hooks/useSaved';
import { useToast } from '../../hooks/useToast';
import { toEdges } from '../../lib/edges';
import { inExpoGo } from '../../lib/expoGo';
import { lightApp } from '../../lib/flavour';
import { arriveBy, walking } from '../../lib/arrive';
import { leaveText } from '../../lib/leaveTime';
import { firstDay } from '../../lib/nightTrips';
import { newTrip, tripKey } from '../../lib/savedThings';
import { placeName } from '../../lib/search';
import { NO_TIMES, couldntUpdateLabel, nextBusesText, rowLabels, timesMissing } from '../../lib/stopView';
import { newOnTheWay, planSummary } from '../../lib/tripPlanner';
import type { LocationState } from '../../lib/tripLocation';
import { AlertBanner } from '../AlertBanner';
import { BACK_REACH, BackLink, Button } from '../ui/Button';
import { FADE, FootFade } from '../ui/FootFade';
import { LoadingLine } from '../ui/Loading';
import { SaveForLater } from '../ui/SaveButton';
import { Text } from '../ui/Text';
import { JourneyTimeline } from './JourneyTimeline';
import { LocationBanner } from './LocationBanner';
import type { PlanMapProps } from './PlanMap';
import { Toast } from './Toast';
import { WhenDrawer } from './WhenDrawer';

const PlanMap: ComponentType<PlanMapProps> | null = inExpoGo
  ? null
  : // eslint-disable-next-line @typescript-eslint/no-require-imports
    require('./PlanMap').default;

/** How tall the map is below the clock, and at most how much of the screen it takes. */
const MAP = { height: 230, share: 0.36 };

type Props = {
  plan: TripPlan;
  reward: ReturnType<typeof planReward>;
  /** Where the journey starts: null for where the phone is, at `address`. */
  start: PlaceResult | null;
  address: string | null;
  end: PlaceResult;
  location: LocationState;
  /** One of the next morning's first trips: when to leave. It can be saved, not started. */
  later?: number;
  /** The last try to start did not work. */
  failed: boolean;
  onAllowLocation(): void;
  onBack(): void;
  onStart(): void;
  /** Saved for later, not taken out again. */
  onSaved(): void;
};

/** Live times for one bus service at the stop where it is boarded. */
function NextBuses({ service, code }: { service: string; code: string }) {
  const { data, error, lastSuccess } = useArrivals(code);
  const now = useNow();
  const maintenance = useNotice(now)?.on ?? false;
  if (timesMissing({ data, error }, stopServices[code], now, maintenance)) return <Soft>{NO_TIMES}</Soft>;
  if (!data) return error ? <Soft>Couldn&apos;t load bus times.</Soft> : <LoadingLine text="Loading bus times" />;
  const rows = mergeServices(data.services, stopServices[code]).filter((r) => r.service === service);
  if (rows.length === 0) return <Soft>No times for bus {service}.</Soft>;
  const labels = rowLabels(rows, stops);
  return (
    <View>
      {rows.map((row, i) => {
        const next = nextBusesText(row, now);
        const to = labels[i].to ? ` to ${labels[i].to}` : '';
        if (!next) return <Soft key={labels[i].key}>{row.operating ? `No estimate${to}` : `Not operating now${to}`}</Soft>;
        return <Soft key={labels[i].key}><Strong>{next.first}</Strong>{next.rest}{to}</Soft>;
      })}
      {error ? <Soft>{couldntUpdateLabel(now, lastSuccess)}</Soft> : null}
    </View>
  );
}

function Soft({ children }: { children: ReactNode }) {
  const p = usePalette();
  return <Text style={[styles.soft, { color: p.mute }]}>{children}</Text>;
}

function Strong({ children }: { children: ReactNode }) {
  const p = usePalette();
  return <Text style={{ color: p.ink, fontWeight: '700' }}>{children}</Text>;
}

/** One trip in full: what it earns, each step of the way, and the button that starts it. */
export function PlanDetail({ plan, reward, start, address, end, location, later, failed, onAllowLocation, onBack, onStart, onSaved }: Props) {
  const p = usePalette();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const mapHeight = Math.round(Math.min(insets.top + MAP.height, height * MAP.share));
  const firstBus = plan.legs.findIndex((l) => l.mode === 'bus');
  const clock = useNow();
  const [big, beside] = lightApp ? [arriveBy(plan, clock), ['at the door', walking(plan)].filter(Boolean).join(', ')] : [`${reward.points} XP`, newOnTheWay(reward)];
  const to = placeName(end);
  const { toast, say, clear } = useToast();
  const [asking, setAsking] = useState(false);
  const key = tripKey({ from: start, to: end });
  const saved = useSavedList(savedTrips).items.find((t) => tripKey(t) === key);
  const save = async (leaveAt: number | null) => {
    if (!(await toggleTrip(saved ?? newTrip(start, end, leaveAt, plan)))) return;
    if (saved) say(savedText('Trip', false));
    else onSaved();
  };
  const [now] = useState(() => Date.now());
  const saveLater = async (leaveAt: number | null) => {
    if (await putTrip(newTrip(start, end, leaveAt, plan))) onSaved();
  };
  return (
    <View style={[styles.screen, { backgroundColor: p.bg }]}>
      {PlanMap ? (
        <View>
          <View style={{ height: mapHeight }}><PlanMap plan={plan} width={width} height={mapHeight} top={insets.top + BACK_REACH} /></View>
          <BackLink over label="All trips" onPress={onBack} />
        </View>
      ) : <View style={styles.side}><BackLink label="All trips" onPress={onBack} /></View>}
      <View style={styles.fill}><ScrollView style={styles.fill} contentContainerStyle={[styles.side, styles.content, PlanMap && styles.belowMap]}>
        <Text accessibilityRole="header" style={[styles.title, { color: p.ink }]}>{to}</Text>
        {later ? <Text style={[styles.leave, { color: p.ink }]}>{leaveText(later, now)}</Text> : null}
        <Text style={[styles.summary, { color: p.mute }]}>{planSummary(plan)}</Text>
        <View style={[styles.reward, { borderColor: p.line }]}>
          <Text condensed style={[styles.xp, { color: p.ink }]}>{big}</Text>
          {beside ? <Text style={[styles.fresh, { color: p.mute }]}>{beside}</Text> : null}
        </View>
        <AlertBanner />
        <JourneyTimeline
          legs={plan.legs}
          from={start ? placeName(start) : 'Your location'}
          address={address}
          to={to}
          extra={(leg, i) => (!later && i === firstBus && leg.stops[0]?.code ? (
            <NextBuses service={leg.service} code={leg.stops[0].code} />
          ) : null)}
        />
      </ScrollView><FootFade /><Toast low toast={toast} onGone={clear} /></View>
      <View style={[styles.side, styles.actions, { paddingBottom: insets.bottom + 12 }]}>
        {later ? (
          <Button label={firstDay(later, now) === 'today' ? 'Save for today' : 'Save for tomorrow'} onPress={() => setAsking(true)} />
        ) : (
          <>
            <LocationBanner state={location} onAllow={onAllowLocation} />
            {failed ? <Text style={[styles.failed, { color: p.ink }]}>Couldn&apos;t start the trip. Try again.</Text> : null}
            <Button label="Start trip" onPress={onStart} />
            <SaveForLater on={!!saved} onPress={() => (saved ? void save(null) : setAsking(true))} />
          </>
        )}
      </View>
      {asking ? (
        <WhenDrawer
          trip={`${to}, ${plan.minutes} min`}
          first={later}
          onSave={(leaveAt) => void (later ? saveLater(leaveAt) : save(leaveAt))}
          onClose={() => setAsking(false)}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  fill: { flex: 1 },
  side: { paddingHorizontal: 20 },
  content: { paddingBottom: FADE },
  belowMap: { paddingTop: 10 },
  title: { marginTop: 6, fontSize: 32, lineHeight: 36, fontWeight: '700' },
  leave: { marginTop: 8, fontSize: 17, fontWeight: '600' },
  summary: { marginTop: 4, fontSize: 17 },
  reward: {
    ...toEdges, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 12, marginTop: 18, marginBottom: 22,
    paddingVertical: 12, borderTopWidth: 1, borderBottomWidth: 1,
  },
  xp: { fontSize: 28, lineHeight: 34 },
  fresh: { fontSize: 16 },
  soft: { fontSize: 16, lineHeight: 21 },
  actions: { paddingTop: 12 },
  failed: { marginBottom: 10, fontSize: 16, textAlign: 'center' },
});
