import { Pressable, StyleSheet, Text, View, useColorScheme } from 'react-native';
import { mergeServices, planReward, stopServices, stops, theme, type TripPlan } from '@transport/shared';
import { useArrivals } from '../../hooks/useArrivals';
import { useNow } from '../../hooks/useNow';
import { couldntUpdateLabel, rowLabels, timesGrey } from '../../lib/stopView';
import type { LocationState } from '../../lib/tripLocation';
import { ServiceRow } from '../ServiceRow';
import { JourneyTimeline } from './JourneyTimeline';
import { Reward } from './Reward';
import { LocationBanner } from './LocationBanner';

type Props = {
  plan: TripPlan;
  reward: ReturnType<typeof planReward>;
  /** Where the journey starts and ends. */
  from: string;
  to: string;
  location: LocationState;
  onAllowLocation(): void;
  onBack(): void;
  onStart(): void;
};

/** Live times for one bus service at the stop where it is boarded. */
function NextBuses({ service, code }: { service: string; code: string }) {
  const p = useColorScheme() === 'dark' ? theme.dark : theme.light;
  const { data, error, lastSuccess } = useArrivals(code);
  const now = useNow();
  if (!data) {
    return <Text style={{ color: p.mute }}>{error ? "Couldn't load arrivals." : 'Loading arrivals…'}</Text>;
  }
  const rows = mergeServices(data.services, stopServices[code]).filter((r) => r.service === service);
  if (rows.length === 0) return <Text style={{ color: p.mute }}>No arrival times for bus {service}.</Text>;
  const labels = rowLabels(rows, stops);
  return (
    <View style={styles.buses}>
      {rows.map((row, i) => (
        <ServiceRow
          key={labels[i].key}
          bare
          row={row}
          to={labels[i].to}
          now={now}
          stale={timesGrey(now, lastSuccess, error)}
        />
      ))}
      {error ? <Text style={{ color: p.mute }}>{couldntUpdateLabel(now, lastSuccess)}</Text> : null}
    </View>
  );
}

export function PlanDetail({ plan, reward, from, to, location, onAllowLocation, onBack, onStart }: Props) {
  const p = useColorScheme() === 'dark' ? theme.dark : theme.light;
  const firstBus = plan.legs.findIndex((l) => l.mode === 'bus');
  return (
    <View>
      <Pressable onPress={onBack} accessibilityRole="button" style={styles.back}>
        <Text style={{ color: p.ink, fontSize: 16 }}>‹ All trips</Text>
      </Pressable>
      <Text style={[styles.title, { color: p.ink }]}>
        {plan.minutes} min to {to}
      </Text>
      <Reward reward={reward} style={styles.reward} />
      <JourneyTimeline
        legs={plan.legs}
        from={from}
        to={to}
        extra={(leg, i) => (i === firstBus && leg.stops[0]?.code ? (
          <NextBuses service={leg.service} code={leg.stops[0].code} />
        ) : null)}
      />
      <LocationBanner state={location} onAllow={onAllowLocation} />
      {location === 'denied' && (
        <Text style={[styles.note, { color: p.mute }]}>Turn on location to earn XP</Text>
      )}
      <Pressable onPress={onStart} accessibilityRole="button" style={styles.start}>
        <Text style={styles.startText}>Start trip</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  back: { paddingHorizontal: 12, paddingVertical: 12, alignSelf: 'flex-start', minHeight: 44 },
  title: { fontSize: 20, fontWeight: '700', marginHorizontal: 12, marginBottom: 8 },
  reward: { marginHorizontal: 12, marginBottom: 4 },
  buses: { gap: 8 },
  note: { marginHorizontal: 12, textAlign: 'center' },
  start: { margin: 12, padding: 14, alignItems: 'center', borderRadius: theme.radius, backgroundColor: theme.accent },
  startText: { color: theme.onAccent, fontSize: 16, fontWeight: '700' },
});
