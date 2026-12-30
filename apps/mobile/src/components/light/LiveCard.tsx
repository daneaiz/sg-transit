import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { distanceKm, findRoute, findStop, formatKm, mergeServices, stops, stopServices, theme, type BusStop, type Point } from '@transport/shared';
import { useArrivals } from '../../hooks/useArrivals';
import { useNotice } from '../../hooks/useNotice';
import { useNow } from '../../hooks/useNow';
import { usePalette } from '../../hooks/usePalette';
import { usePins } from '../../hooks/usePins';
import { cardBuses, moreBuses, type CardBus } from '../../lib/cardBuses';
import { NO_TIMES, steadyKeys, timesGrey, timesMissing, towards } from '../../lib/stopView';
import { Appear } from '../ui/Appear';
import { Icon } from '../ui/Icons';
import { LoadingLine } from '../ui/Loading';
import { Plate } from '../ui/Plate';
import { Press } from '../ui/Press';
import { Text } from '../ui/Text';

/** Stops go by as the map is dragged. Times are only asked for once one has stayed this long. */
const STAY_MS = 300;
/** How many buses there is room for. */
const SHOWN = 3;
/** Text grows with the phone's own size up to here: each bus keeps to one line. */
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
  if (!stop) {
    return (
      <View style={[styles.card, styles.middle]}>
        {hint ? (
          <Appear key={hint.title} from={0}>
            <Text style={[styles.name, { color: p.ink }]}>{hint.title}</Text>
            <Text style={[styles.hint, { color: p.mute }]}>{hint.text}</Text>
          </Appear>
        ) : <LoadingLine text="Finding your stop" />}
      </View>
    );
  }
  return <Stop key={stayed === stop.code ? `live ${stop.code}` : 'passing'} stop={stop} live={stayed === stop.code} me={me} nearest={nearest} />;
}

function Stop({ stop, live, me, nearest }: { stop: BusStop; live: boolean; me: Point | null; nearest: boolean }) {
  const p = usePalette();
  const { code } = stop;
  const { data, error, lastSuccess } = useArrivals(live ? code : undefined);
  const now = useNow();
  const old = timesGrey(now, lastSuccess, error);
  const rows = data ? mergeServices(data.services, stopServices[code]) : [];
  const keys = steadyKeys(rows);
  const { pinned } = usePins(code, rows);
  const shown = cardBuses(rows, pinned, now, SHOWN);
  const more = moreBuses(rows, shown);
  const buses = shown.map((bus) => {
    const row = rows[bus.index];
    return { ...bus, key: keys[bus.index], to: towards(row, findRoute(row.service, code, row.destination)?.route.stops.at(-1), stops) };
  });
  const missing = timesMissing({ data, error }, stopServices[code], now, useNotice(now)?.on ?? false);
  const message = missing ? NO_TIMES : data ? 'No buses due right now' : error ? "Couldn't load bus times" : null;
  const far = me ? formatKm(distanceKm(me, stop)) : null;
  const spoken = buses.map(({ service, to, next, then }) => (
    `bus ${service}${to ? ` to ${to}` : ''} ${next === 'Arr' ? 'arriving' : `in ${next}`}${then ? `, then ${then}` : ''}`
  )).concat(more ?? []).join('. ');
  return (
    <Press
      onPress={() => router.push(`/stop/${code}`)}
      accessibilityRole="button"
      accessibilityLabel={`${stop.name}, stop ${code}${nearest ? ', nearest to you' : ''}${far ? `, ${far} away` : ''}. ${buses.length > 0 && !missing ? spoken : message ?? 'Loading'}`}
      style={styles.card}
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
          {buses.map(({ key, to, ...bus }) => <Bus key={key} bus={bus} to={to} old={old} />)}
          {more ? (
            <View style={styles.more}>
              <Text style={[styles.moreText, { color: p.ink }]} maxFontSizeMultiplier={MOST}>{more}</Text>
              <Icon name="chevron-right" size={16} color={p.ink} />
            </View>
          ) : null}
        </Appear>
      ) : message === null ? <LoadingLine text="Loading bus times" style={styles.wait} />
        : <Text style={[styles.message, { color: p.mute }]} maxFontSizeMultiplier={MOST}>{message}</Text>}
    </Press>
  );
}

/** A bus in a row: its number, where it goes, its next time and the one after. */
function Bus({ bus, to, old }: { bus: CardBus; to?: string; old: boolean }) {
  const p = usePalette();
  const { fontScale } = useWindowDimensions();
  const time = { width: TIME * Math.min(Math.max(fontScale, 1), MOST) };
  const arriving = bus.next === 'Arr' && !old;
  return (
    <View style={styles.bus}>
      <View style={styles.number}><Plate label={bus.service} faint={old} /></View>
      <Text numberOfLines={1} maxFontSizeMultiplier={MOST} style={[styles.to, { color: p.ink }]}>{to ?? ''}</Text>
      <View style={[styles.next, time]}>
        <View style={arriving && styles.arriving}>
          <Text
            numberOfLines={1} maxFontSizeMultiplier={MOST}
            style={[styles.time, arriving ? styles.arrivingText : { color: old ? p.mute : p.ink }]}
          >
            {bus.next}
          </Text>
        </View>
      </View>
      <Text numberOfLines={1} maxFontSizeMultiplier={MOST} style={[styles.then, time, { color: p.mute }]}>{bus.then ?? ''}</Text>
    </View>
  );
}

/** How tall it is unless text is set large. The map goes by it until the card has been measured. */
export const CARD = 214;
const ROW = 40;
const MORE = 28;
const TIMES = 6 + SHOWN * ROW + MORE;
/** The width of a time: "15 min". */
const TIME = 52;

const styles = StyleSheet.create({
  fill: { flex: 1 },
  card: { minHeight: CARD, paddingHorizontal: 20, paddingTop: 18, paddingBottom: 12 },
  middle: { justifyContent: 'center' },
  head: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  name: { fontSize: 17, lineHeight: 22, fontWeight: '600' },
  hint: { marginTop: 2, fontSize: 15, lineHeight: 20 },
  tag: { paddingHorizontal: 7, borderRadius: 4 },
  tagText: { fontSize: 14, lineHeight: 22, fontWeight: '600' },
  far: { fontSize: 15 },
  buses: { minHeight: TIMES, paddingTop: 6 },
  bus: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: ROW },
  more: { flexDirection: 'row', alignItems: 'center', gap: 2, minHeight: MORE },
  moreText: { fontSize: 15, lineHeight: 20, fontWeight: '600' },
  number: { minWidth: 58, alignItems: 'flex-start' },
  to: { flex: 1, fontSize: 16 },
  next: { alignItems: 'flex-end' },
  time: { fontSize: 16, lineHeight: 21, fontWeight: '700', fontVariant: ['tabular-nums'] },
  arriving: { paddingHorizontal: 7, borderRadius: 4, backgroundColor: theme.arriving },
  arrivingText: { color: theme.onArriving },
  then: { fontSize: 15, textAlign: 'right', fontVariant: ['tabular-nums'] },
  wait: { minHeight: TIMES },
  message: { minHeight: TIMES, paddingTop: 12, fontSize: 16 },
});
