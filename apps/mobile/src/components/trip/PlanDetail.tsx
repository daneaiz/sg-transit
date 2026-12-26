import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { mergeServices, stopServices, stops, type planReward, type TripPlan } from '@transport/shared';
import { useArrivals } from '../../hooks/useArrivals';
import { useNotice } from '../../hooks/useNotice';
import { useNow } from '../../hooks/useNow';
import { usePalette } from '../../hooks/usePalette';
import { NO_TIMES, couldntUpdateLabel, nextBusesText, rowLabels, timesMissing } from '../../lib/stopView';
import { newOnTheWay, planSummary } from '../../lib/tripPlanner';
import type { LocationState } from '../../lib/tripLocation';
import { AlertBanner } from '../AlertBanner';
import { BackLink, Button } from '../ui/Button';
import { LoadingLine } from '../ui/Loading';
import { Text } from '../ui/Text';
import { JourneyTimeline } from './JourneyTimeline';
import { LocationBanner } from './LocationBanner';

type Props = {
  plan: TripPlan;
  reward: ReturnType<typeof planReward>;
  /** Where the journey starts and ends. */
  from: string;
  address: string | null;
  to: string;
  location: LocationState;
  /** The last try to start did not work. */
  failed: boolean;
  onAllowLocation(): void;
  onBack(): void;
  onStart(): void;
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
export function PlanDetail({ plan, reward, from, address, to, location, failed, onAllowLocation, onBack, onStart }: Props) {
  const p = usePalette();
  const insets = useSafeAreaInsets();
  const firstBus = plan.legs.findIndex((l) => l.mode === 'bus');
  const fresh = newOnTheWay(reward);
  return (
    <View style={[styles.screen, { backgroundColor: p.bg }]}>
      <View style={styles.side}><BackLink label="All trips" onPress={onBack} /></View>
      <ScrollView style={styles.fill} contentContainerStyle={[styles.side, styles.content]}>
        <Text accessibilityRole="header" style={[styles.title, { color: p.ink }]}>{to}</Text>
        <Text style={[styles.summary, { color: p.mute }]}>{planSummary(plan)}</Text>
        <View style={[styles.reward, { borderColor: p.line }]}>
          <Text condensed style={[styles.xp, { color: p.ink }]}>{reward.points} XP</Text>
          {fresh ? <Text style={[styles.fresh, { color: p.mute }]}>{fresh}</Text> : null}
        </View>
        <AlertBanner />
        <JourneyTimeline
          legs={plan.legs}
          from={from}
          address={address}
          to={to}
          extra={(leg, i) => (i === firstBus && leg.stops[0]?.code ? (
            <NextBuses service={leg.service} code={leg.stops[0].code} />
          ) : null)}
        />
      </ScrollView>
      <View style={[styles.side, styles.actions, { paddingBottom: insets.bottom + 12 }]}>
        <LocationBanner state={location} onAllow={onAllowLocation} />
        {failed ? <Text style={[styles.failed, { color: p.ink }]}>Couldn&apos;t start the trip. Try again.</Text> : null}
        <Button label="Start trip" onPress={onStart} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  fill: { flex: 1 },
  side: { paddingHorizontal: 20 },
  content: { paddingBottom: 12 },
  title: { marginTop: 6, fontSize: 32, lineHeight: 36, fontWeight: '700' },
  summary: { marginTop: 4, fontSize: 17 },
  reward: {
    flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 12, marginTop: 18, marginBottom: 22,
    paddingVertical: 12, borderTopWidth: 1, borderBottomWidth: 1,
  },
  xp: { fontSize: 28, lineHeight: 34 },
  fresh: { fontSize: 16 },
  soft: { fontSize: 16, lineHeight: 21 },
  actions: { paddingTop: 12 },
  failed: { marginBottom: 10, fontSize: 16, textAlign: 'center' },
});
