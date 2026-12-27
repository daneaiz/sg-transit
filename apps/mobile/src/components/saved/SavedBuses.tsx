import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { etaLabel, findRoute, findStop, formatKm, stops, type Point } from '@transport/shared';
import { useArrivals } from '../../hooks/useArrivals';
import { useNow } from '../../hooks/useNow';
import { usePalette } from '../../hooks/usePalette';
import { savedBuses, useSavedList } from '../../hooks/useSaved';
import { toEdges } from '../../lib/edges';
import { openRide } from '../../lib/openRide';
import { busKey, whereToCatch, type SavedBus } from '../../lib/savedThings';
import { timesGrey } from '../../lib/stopView';
import { Appear } from '../ui/Appear';
import { LoadingDots } from '../ui/Loading';
import { Plate } from '../ui/Plate';
import { Press } from '../ui/Press';
import { Text } from '../ui/Text';
import { Time } from '../ui/Time';
import { BusSteps } from './BusSteps';

/** The saved buses, each with its next time at the stop closest to the rider. */
export function SavedBuses({ from, refreshToken }: { from: Point | null; refreshToken: number }) {
  const p = usePalette();
  const { items, ready } = useSavedList(savedBuses);
  if (!ready) return null;
  if (items.length === 0) {
    return (
      <Appear style={[styles.empty, { borderColor: p.line }]}>
        <Text accessibilityRole="header" style={[styles.title, { color: p.ink }]}>No buses saved yet</Text>
        <Text style={[styles.text, { color: p.mute }]}>Got a favourite? Two taps and it parks here.</Text>
        <BusSteps />
      </Appear>
    );
  }
  return (
    <View style={styles.side}>
      {items.map((b) => <Bus key={busKey(b)} bus={b} from={from} refreshToken={refreshToken} />)}
      <Text style={[styles.foot, { color: p.mute }]}>
        {from ? 'Times are for the stop closest to you.' : 'Times are for the stop where you saved each bus.'}
      </Text>
      <Text style={[styles.how, { color: p.mute }]}>To add a bus, tap its bookmark at any stop.</Text>
    </View>
  );
}

function Bus({ bus, from, refreshToken }: { bus: SavedBus; from: Point | null; refreshToken: number }) {
  const p = usePalette();
  const at = whereToCatch(bus, from);
  const { data, error, lastSuccess, refresh } = useArrivals(at?.stop.code);
  const now = useNow();
  useEffect(() => {
    if (refreshToken) void refresh();
  }, [refreshToken]); // eslint-disable-line react-hooks/exhaustive-deps
  const end = findStop(stops, bus.end)?.name ?? `stop ${bus.end}`;
  // A stop can have the bus in both directions, and a short trip ends before the last stop.
  const rows = (data?.services ?? []).filter((s) => s.service === bus.service);
  const row = rows.find((r) => r.destination === bus.end)
    ?? rows.find((r) => at && findRoute(bus.service, at.stop.code, r.destination)?.route.stops.at(-1) === bus.end);
  const label = row?.next.map((b) => etaLabel(b.eta, now)).find((l) => l !== null) ?? null;
  const time = label ?? (data ? 'Not due' : error || !at ? 'No times' : null);
  const where = at ? `${at.stop.name}${at.km === undefined ? '' : `, ${formatKm(at.km)}`}` : 'Stop not found';
  return (
    <Press
      onPress={() => (at ? openRide(at.stop.code, { service: bus.service, destination: bus.end }) : undefined)}
      accessibilityRole="button"
      accessibilityLabel={`Bus ${bus.service} to ${end}, at ${where}. ${label === 'Arr' ? 'Arriving' : time ?? 'Loading'}`}
      style={[styles.row, { borderBottomColor: p.line }]}
    >
      <View style={styles.plate}><Plate label={bus.service} /></View>
      <View style={styles.main}>
        <Text style={[styles.name, { color: p.ink }]} numberOfLines={1}>To {end}</Text>
        <Text style={[styles.detail, { color: p.mute }]} numberOfLines={1}>{where}</Text>
      </View>
      {time === null ? <LoadingDots />
        : label ? <Time strong label={label} old={timesGrey(now, lastSuccess, error)} />
        : <Text style={[styles.detail, { color: p.mute }]}>{time}</Text>}
    </Press>
  );
}

const styles = StyleSheet.create({
  empty: { margin: 20, paddingHorizontal: 20, paddingTop: 20, paddingBottom: 13, borderWidth: 1, borderRadius: 10 },
  title: { fontSize: 20, fontWeight: '700' },
  text: { marginTop: 4, marginBottom: 8, fontSize: 16, lineHeight: 22 },
  side: { paddingHorizontal: 20 },
  row: { ...toEdges, flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 70, paddingVertical: 12, borderBottomWidth: 1 },
  plate: { minWidth: 58, alignItems: 'flex-start' },
  main: { flex: 1, gap: 1 },
  name: { fontSize: 17, fontWeight: '600' },
  detail: { fontSize: 15 },
  foot: { marginTop: 14, fontSize: 15 },
  how: { marginTop: 4, fontSize: 15 },
});
