import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  findStop, ridePlan, rideReward, seenKey, stops, stopsBefore, type TripPlan,
} from '@transport/shared';
import { AlertButton } from '../../../components/AlertButton';
import { NextBuses } from '../../../components/NextBuses';
import { SpotTop } from '../../../components/SpotPicture';
import { StopTimeline } from '../../../components/trip/StopTimeline';
import { Toast } from '../../../components/trip/Toast';
import { BackLink, Button } from '../../../components/ui/Button';
import { Icon } from '../../../components/ui/Icons';
import { Plate } from '../../../components/ui/Plate';
import { Press } from '../../../components/ui/Press';
import { SaveButton } from '../../../components/ui/SaveButton';
import { Text } from '../../../components/ui/Text';
import { useBusAlert } from '../../../hooks/useBusAlert';
import { useNextBus } from '../../../hooks/useNextBus';
import { usePalette } from '../../../hooks/usePalette';
import { questStore, useQuest } from '../../../hooks/useQuest';
import { savedBuses, savedText, toggleBus, useSavedList } from '../../../hooks/useSaved';
import { useToast } from '../../../hooks/useToast';
import { lightApp } from '../../../lib/flavour';
import { goBack } from '../../../lib/goBack';
import { busKey, type SavedBus } from '../../../lib/savedThings';

export default function RideRoute() {
  const p = usePalette();
  const { stop, service, to } = useLocalSearchParams<{ stop: string; service: string; to?: string }>();
  const plan = useMemo(() => ridePlan(service, stop, to), [service, stop, to]);
  if (!plan) {
    return (
      <View style={styles.side}>
        <BackLink label="Back" onPress={goBack} />
        <Text style={{ color: p.ink, fontSize: 16 }}>This bus goes no further from here.</Text>
      </View>
    );
  }
  return <RideScreen plan={plan} destination={to} />;
}

/** A bus to take with no destination: when it comes, what it could earn and where it goes. */
function RideScreen({ plan, destination }: { plan: TripPlan; destination?: string }) {
  const p = usePalette();
  const insets = useSafeAreaInsets();
  const { collection } = useQuest();
  const [failed, setFailed] = useState(false);
  const leg = plan.legs[0];
  const from = leg.stops[0];
  const spot = findStop(stops, from.code);
  const next = useNextBus(from.code, leg.service, destination);

  const { toast, say, clear } = useToast();
  const alert = useBusAlert({
    stop: spot, code: from.code, service: leg.service, to: destination, next: next.row?.operating ? next.row.next : [],
    known: next.row !== undefined && !next.stale && !next.missing, now: next.now, say,
  });
  const bus: SavedBus = { service: leg.service, end: leg.stops[leg.stops.length - 1].code, stop: from.code };
  const saved = useSavedList(savedBuses).items.some((b) => busKey(b) === busKey(bus));
  const save = async () => {
    if (await toggleBus(bus)) say(savedText(`Bus ${leg.service}`, !saved));
  };

  const start = async () => {
    setFailed(false);
    await questStore.start(plan, leg.towards, Date.now());
    if (questStore.getTrip()) router.dismissTo('/');
    else setFailed(true);
  };

  const known = new Set(collection.seen);
  const ahead = leg.stops.map((s, i) => {
    const key = seenKey(leg, s);
    const isNew = i > 0 && !known.has(key);
    known.add(key);
    return { code: s.code, name: s.name, passed: false, current: i === 0, isNew };
  });
  const before = stopsBefore(leg.service, from.code, destination)
    .map((s) => ({ ...s, passed: true, current: false, isNew: false }));

  const { points } = rideReward(plan, collection);

  return (
    <View style={[styles.flex, { backgroundColor: p.bg }]}>
      <SpotTop stop={spot} bus={{ service: leg.service, at: next.place, to: destination, turn: next.turn, left: next.left }} />
      <View style={styles.side}>
        <View style={styles.plate}>
          <Plate size="large" label={leg.service} />
          <SaveButton name={`bus ${leg.service}`} on={saved} onPress={() => void save()} />
        </View>
        <Text accessibilityRole="header" style={[styles.title, { color: p.ink }]}>to {leg.towards}</Text>
        <Press
          onPress={() => router.push(`/stop/${from.code}`)} accessibilityRole="button" accessibilityLabel={`From ${from.name}. All buses at this stop`}
          hitSlop={8} style={styles.from}
        >
          <Text style={[styles.fromText, { color: p.mute }]}>from {from.name}</Text>
          <Icon name="chevron-right" size={18} color={p.mute} />
        </Press>
        <View style={styles.times}><NextBuses {...next} /></View>
        {lightApp ? null : (
          <Text style={[styles.earn, { color: p.mute }]}>
            <Text style={[styles.xp, { color: p.ink }]}>Up to {points} XP.</Text> Get off anywhere and keep the XP for the part you ride.
          </Text>
        )}
      </View>
      <View style={styles.flex}>
        <StopTimeline stops={[...before, ...ahead]} color={p.ink} />
        <Toast low toast={toast} onGone={clear} />
      </View>
      <View style={[styles.side, styles.actions, { paddingBottom: 8 + insets.bottom }]}>
        {failed ? <Text style={[styles.failed, { color: p.ink }]}>Couldn&apos;t start the ride. Try again.</Text> : null}
        <Button label="Ride this bus" onPress={() => void start()} />
        <AlertButton {...alert} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  side: { paddingHorizontal: 20 },
  plate: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 10, marginBottom: 10 },
  title: { fontSize: 25, lineHeight: 30, fontWeight: '700' },
  from: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 2, marginTop: 2 },
  fromText: { flexShrink: 1, fontSize: 17 },
  times: { marginTop: 14 },
  earn: { marginTop: 14, marginBottom: 6, fontSize: 16, lineHeight: 21 },
  xp: { fontWeight: '700' },
  actions: { paddingTop: 10 },
  failed: { marginBottom: 10, fontSize: 16, textAlign: 'center' },
});
