import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { distanceKm, findStop, formatKm, mergeServices, stops, stopServices, theme, type BusStop, type Point } from '@transport/shared';
import { useArrivals } from '../../hooks/useArrivals';
import { useNotice } from '../../hooks/useNotice';
import { useNow } from '../../hooks/useNow';
import { usePalette } from '../../hooks/usePalette';
import { usePins } from '../../hooks/usePins';
import { cardBuses, type CardBus } from '../../lib/cardBuses';
import { NO_TIMES, rowLabels, timesGrey, timesMissing } from '../../lib/stopView';
import { Appear } from '../ui/Appear';
import { LoadingLine } from '../ui/Loading';
import { Plate } from '../ui/Plate';
import { Press } from '../ui/Press';
import { Text } from '../ui/Text';

/** Stops go by as the map is dragged. Times are only asked for once one has stayed this long. */
const STAY_MS = 300;
/** Text grows with the phone's own size up to here: five buses share one line. */
const MOST = 1.3;

/** The stop under the pin, live: how far it is, and its next buses. A tap opens it. */
export function LiveCard({ code, me, nearest, hint }: {
  code: string | null;
  me: Point | null;
  /** It is the closest to the rider. */
  nearest: boolean;
  /** What to say with no stop picked. */
  hint: { title: string; text: string } | null;
}) {
  const p = usePalette();
  const [stayed, setStayed] = useState(code);
  useEffect(() => {
    const id = setTimeout(() => setStayed(code), STAY_MS);
    return () => clearTimeout(id);
  }, [code]);
  const stop = code === null ? undefined : findStop(stops, code);
  const look = [styles.card, { backgroundColor: p.bg, boxShadow: `0 1px 0 ${p.edge}` }];
  if (!stop) {
    return (
      <View style={[look, styles.middle]}>
        {hint ? (
          <Appear key={hint.title} from={0}>
            <Text style={[styles.name, { color: p.ink }]}>{hint.title}</Text>
            <Text style={[styles.hint, { color: p.mute }]}>{hint.text}</Text>
          </Appear>
        ) : <LoadingLine text="Finding your stop" />}
      </View>
    );
  }
  return <Stop key={stayed === stop.code ? `live ${stop.code}` : 'passing'} stop={stop} live={stayed === stop.code} me={me} nearest={nearest} look={look} />;
}

function Stop({ stop, live, me, nearest, look }: { stop: BusStop; live: boolean; me: Point | null; nearest: boolean; look: object }) {
  const p = usePalette();
  const { code } = stop;
  const { data, error, lastSuccess } = useArrivals(live ? code : undefined);
  const now = useNow();
  const old = timesGrey(now, lastSuccess, error);
  const rows = data ? mergeServices(data.services, stopServices[code]) : [];
  const names = rowLabels(rows, stops);
  const { pinned } = usePins(code, rows);
  const buses = cardBuses(rows, pinned, now);
  const missing = timesMissing({ data, error }, stopServices[code], now, useNotice(now)?.on ?? false);
  const message = missing ? NO_TIMES : data ? 'No buses due right now' : error ? "Couldn't load bus times" : null;
  const far = me ? formatKm(distanceKm(me, stop)) : null;
  const spoken = buses.map(({ service, index, next, then }) => {
    const to = names[index].to ? ` to ${names[index].to}` : '';
    return `bus ${service}${to} ${next === 'Arr' ? 'arriving' : `in ${next}`}${then ? `, then ${then}` : ''}`;
  }).join('. ');
  return (
    <Press
      sinks
      onPress={() => router.push(`/stop/${code}`)}
      accessibilityRole="button"
      accessibilityLabel={`${stop.name}, stop ${code}${nearest ? ', nearest to you' : ''}${far ? `, ${far} away` : ''}. ${spoken || (message ?? 'Loading')}`}
      style={look}
    >
      <View style={styles.head}>
        <Text style={[styles.name, styles.fill, { color: p.ink }]} maxFontSizeMultiplier={MOST} numberOfLines={1}>{stop.name}</Text>
        {nearest ? (
          <View style={[styles.tag, { backgroundColor: p.panel }]}>
            <Text style={[styles.tagText, { color: p.ink }]} maxFontSizeMultiplier={MOST}>Nearest</Text>
          </View>
        ) : null}
        {far ? <Text style={[styles.far, { color: p.mute }]} maxFontSizeMultiplier={MOST}>{far}</Text> : null}
      </View>
      {buses.length > 0 && !missing ? (
        <Appear from={4} style={styles.buses}>
          {buses.map((b) => <Bus key={names[b.index].key} bus={b} to={names[b.index].to} old={old} />)}
        </Appear>
      ) : message === null ? <LoadingLine text="Loading bus times" style={styles.wait} />
        : <Text style={[styles.message, { color: p.mute }]} maxFontSizeMultiplier={MOST}>{message}</Text>}
    </Press>
  );
}

/** A bus number, its next time, and the one after. Where the same number goes both ways, where it is heading says more than that. */
function Bus({ bus, to, old }: { bus: CardBus; to?: string; old: boolean }) {
  const p = usePalette();
  const arriving = bus.next === 'Arr' && !old;
  return (
    <View style={styles.bus}>
      <Plate label={bus.service} faint={old} />
      <View style={[styles.next, arriving && styles.arriving]}>
        <Text
          numberOfLines={1} maxFontSizeMultiplier={MOST}
          style={[styles.time, arriving ? styles.arrivingText : { color: old ? p.mute : p.ink }]}
        >
          {bus.next}
        </Text>
      </View>
      <Text numberOfLines={1} maxFontSizeMultiplier={MOST} style={[styles.then, { color: p.mute }]}>{to ? `to ${to}` : bus.then ?? ' '}</Text>
    </View>
  );
}

/** How tall it is unless text is set large. The map goes by it until the card has been measured. */
export const CARD = 134;
const TIMES = 80;

const styles = StyleSheet.create({
  fill: { flex: 1 },
  card: { minHeight: CARD, paddingHorizontal: 16, paddingVertical: 14, borderRadius: theme.radius },
  middle: { justifyContent: 'center' },
  head: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  name: { fontSize: 17, lineHeight: 22, fontWeight: '600' },
  hint: { marginTop: 2, fontSize: 15, lineHeight: 20 },
  tag: { paddingHorizontal: 7, borderRadius: 4 },
  tagText: { fontSize: 14, lineHeight: 22, fontWeight: '600' },
  far: { fontSize: 15 },
  buses: { flexDirection: 'row', minHeight: TIMES, paddingTop: 9 },
  // Five to a line, however few there are.
  bus: { width: '20%', paddingRight: 6, alignItems: 'flex-start', gap: 3 },
  next: { minHeight: 22, justifyContent: 'center' },
  time: { fontSize: 15, lineHeight: 20, fontWeight: '600', fontVariant: ['tabular-nums'] },
  arriving: { paddingHorizontal: 7, borderRadius: 4, backgroundColor: theme.arriving },
  arrivingText: { fontWeight: '700', color: theme.onArriving },
  then: { fontSize: 15, lineHeight: 18, fontVariant: ['tabular-nums'] },
  wait: { minHeight: TIMES },
  message: { minHeight: TIMES, paddingTop: 12, fontSize: 16 },
});
