import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View, useColorScheme } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  mergeServices, ridePlan, rideReward, seenKey, stopServices, theme, type TripPlan,
} from '@transport/shared';
import { ServiceRow } from '../../../components/ServiceRow';
import { Reward } from '../../../components/trip/Reward';
import { StopTimeline } from '../../../components/trip/StopTimeline';
import { useArrivals } from '../../../hooks/useArrivals';
import { useNow } from '../../../hooks/useNow';
import { questStore, useQuest } from '../../../hooks/useQuest';
import { timesGrey } from '../../../lib/stopView';

export default function RideRoute() {
  const p = useColorScheme() === 'dark' ? theme.dark : theme.light;
  const { stop, service, to } = useLocalSearchParams<{ stop: string; service: string; to?: string }>();
  const plan = useMemo(() => ridePlan(service, stop, to), [service, stop, to]);
  if (!plan) return <Text style={[styles.none, { color: p.mute }]}>This bus goes no further from here.</Text>;
  return <RideScreen plan={plan} destination={to} />;
}

/** A bus to take with no destination: when it comes, what it could earn and where it goes. */
function RideScreen({ plan, destination }: { plan: TripPlan; destination?: string }) {
  const p = useColorScheme() === 'dark' ? theme.dark : theme.light;
  const insets = useSafeAreaInsets();
  const { collection } = useQuest();
  const [failed, setFailed] = useState(false);
  const leg = plan.legs[0];
  const from = leg.stops[0];

  const start = async () => {
    setFailed(false);
    await questStore.start(plan, leg.towards, Date.now());
    if (questStore.getTrip()) router.dismissTo('/');
    else setFailed(true);
  };

  const known = new Set(collection.seen);
  const stops = leg.stops.map((s, i) => {
    const key = seenKey(leg, s);
    const isNew = i > 0 && !known.has(key);
    known.add(key);
    return { name: s.name, passed: false, current: i === 0, isNew };
  });

  return (
    <View style={[styles.flex, { backgroundColor: p.bg }]}>
      <View style={[styles.head, { backgroundColor: p.top }]}>
        <Text accessibilityRole="header" style={[styles.title, { color: p.onTop }]}>Bus {leg.service}</Text>
        <Text style={{ color: p.onTop }}>From {from.name} towards {leg.towards}</Text>
      </View>
      <NextBuses stop={from.code} service={leg.service} destination={destination} />
      <View style={styles.earn}>
        <Reward reward={rideReward(plan, collection)} upTo />
        <Text style={{ color: p.mute }}>Get off anywhere. You keep the points for the part you ride.</Text>
      </View>
      <StopTimeline stops={stops} color={p.ink} />
      <View style={[styles.actions, { borderTopColor: p.line, paddingBottom: 12 + insets.bottom }]}>
        {failed ? <Text style={[styles.failed, { color: p.ink }]}>Couldn&apos;t start the ride. Try again.</Text> : null}
        <Pressable onPress={() => void start()} accessibilityRole="button" style={styles.go}>
          <Text style={styles.goText}>Ride this bus</Text>
        </Pressable>
        <Pressable onPress={() => router.push(`/stop/${from.code}`)} accessibilityRole="button" style={styles.link}>
          <Text style={[styles.linkText, { color: p.ink }]}>All buses at this stop</Text>
        </Pressable>
      </View>
    </View>
  );
}

function NextBuses({ stop, service, destination }: { stop: string; service: string; destination?: string }) {
  const { data, error, lastSuccess } = useArrivals(stop);
  const now = useNow();
  const rows = data ? mergeServices(data.services, stopServices[stop]).filter((r) => r.service === service) : [];
  const row = rows.find((r) => r.destination === destination) ?? rows[0];
  return row ? <ServiceRow row={row} now={now} stale={timesGrey(now, lastSuccess, error)} /> : null;
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  none: { padding: 24, textAlign: 'center' },
  head: { paddingHorizontal: 16, paddingTop: 4, paddingBottom: 16 },
  title: { fontSize: 24, fontWeight: '800' },
  earn: { paddingHorizontal: 16, paddingTop: 14, paddingBottom: 6, gap: 8 },
  actions: { paddingTop: 12, paddingHorizontal: 16, gap: 4, borderTopWidth: StyleSheet.hairlineWidth },
  go: { minHeight: 52, alignItems: 'center', justifyContent: 'center', borderRadius: theme.radius, backgroundColor: theme.accent },
  goText: { color: theme.onAccent, fontSize: 18, fontWeight: '800' },
  link: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  linkText: { fontSize: 15, fontWeight: '600', textDecorationLine: 'underline' },
  failed: { textAlign: 'center', paddingBottom: 8 },
});
