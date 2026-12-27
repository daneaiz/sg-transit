import { router } from 'expo-router';
import { useEffect } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { formatKm, mergeServices, stopServices, stops } from '@transport/shared';
import type { BusStop } from '@transport/shared';
import { useArrivals } from '../hooks/useArrivals';
import { useNotice } from '../hooks/useNotice';
import { useNow } from '../hooks/useNow';
import { usePalette } from '../hooks/usePalette';
import { usePins } from '../hooks/usePins';
import { nextPerService } from '../lib/nextPerService';
import { pinnedFirst } from '../lib/pins';
import { NO_TIMES, couldntUpdateLabel, rowLabels, stopTitle, timesGrey, timesMissing } from '../lib/stopView';
import { Appear } from './ui/Appear';
import { PinIcon } from './ui/Icons';
import { LoadingLine } from './ui/Loading';
import { Plate } from './ui/Plate';
import { Press } from './ui/Press';
import { Text } from './ui/Text';
import { Time } from './ui/Time';

/** Pass `stop`, or `code` alone for a saved stop that is no longer in stops.json. */
export function StopCard({
  stop,
  code: codeProp,
  km,
  refreshToken,
  alone = false,
}: {
  stop?: BusStop;
  code?: string;
  km?: number;
  /** Change this value to force an immediate refresh (pull-to-refresh). */
  refreshToken?: number;
  /** Not in a list, so no line below it. */
  alone?: boolean;
}) {
  const code = stop?.code ?? codeProp ?? '';
  const title = stopTitle(stop, code);
  const p = usePalette();
  const { data, error, lastSuccess, refresh } = useArrivals(code);
  const now = useNow();
  useEffect(() => {
    if (refreshToken) void refresh();
  }, [refreshToken]); // eslint-disable-line react-hooks/exhaustive-deps
  const grey = timesGrey(now, lastSuccess, error);
  const rows = data ? mergeServices(data.services, stopServices[code]) : [];
  const labels = rowLabels(rows, stops);
  const { pinned } = usePins(code, rows);
  const next = pinnedFirst(
    nextPerService(rows, now).map((n) => ({ ...n, pinned: pinned(rows[n.index]) })),
    (n) => n.pinned,
  );
  const spoken = next.map((n) => `${n.pinned ? 'pinned ' : ''}${n.service} ${n.label === 'Arr' ? 'arriving' : n.label}`).join(', ');
  const side = km !== undefined ? formatKm(km) : stop?.road;
  const missing = timesMissing({ data, error }, stopServices[code], now, useNotice(now)?.on ?? false);
  const message = missing ? NO_TIMES : data ? 'No buses due right now' : error ? "Couldn't load arrivals." : null;

  return (
    <Press
      onPress={() => router.push(`/stop/${code}`)}
      accessibilityRole="button"
      accessibilityLabel={`${title}, stop ${code}${km !== undefined ? `, ${formatKm(km)} away` : ''}. ${spoken || (message ?? 'Loading')}`}
      style={styles.card}
    >
      <View style={styles.head}>
        <Text style={[styles.name, { color: p.ink }]} numberOfLines={1}>
          {title}
        </Text>
        {side ? <Text style={[styles.side, { color: p.mute }]} numberOfLines={1}>{side}</Text> : null}
      </View>
      {next.length > 0 ? (
        // Runs to the screen edges, so a cut-off number shows there is more to swipe to.
        <Appear from={4} style={styles.strip}><ScrollView
          horizontal
          // When every time fits, a swipe over them turns the page they are on instead.
          alwaysBounceHorizontal={false}
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.times}
        >
          {next.map((n) => (
            <BusTime
              key={labels[n.index].key}
              service={n.service}
              label={n.label}
              to={labels[n.index].to}
              pinned={n.pinned}
              grey={grey}
            />
          ))}
        </ScrollView></Appear>
      ) : message === null ? (
        <LoadingLine text="Loading" style={styles.loading} />
      ) : (
        <Text style={[styles.message, { color: p.mute }]}>{message}</Text>
      )}
      {data && error && !missing ? (
        <Text style={{ color: p.mute, fontSize: 14 }}>{couldntUpdateLabel(now, lastSuccess)}</Text>
      ) : null}
      {alone ? null : <View style={[styles.rule, { backgroundColor: p.line }]} />}
    </Press>
  );
}

/** One bus number with its time below. */
function BusTime({ service, label, to, pinned, grey }: {
  service: string; label: string; to?: string; pinned: boolean; grey: boolean;
}) {
  const p = usePalette();
  return (
    <View style={styles.time}>
      <View style={styles.number}>
        <Plate label={service} faint={grey} />
        {pinned ? <PinIcon color={p.ink} filled /> : null}
      </View>
      <Time label={label} old={grey} />
      {to ? <Text style={[styles.to, { color: p.mute }]} numberOfLines={1}>to {to}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { paddingHorizontal: 20, paddingTop: 16, gap: 8 },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 12 },
  name: { flex: 1, fontSize: 17, fontWeight: '600' },
  side: { flexShrink: 1, fontSize: 15 },
  strip: { marginHorizontal: -20 },
  times: { gap: 10, paddingHorizontal: 20 },
  time: { minWidth: 64, maxWidth: 130, alignItems: 'flex-start', gap: 5 },
  number: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  to: { fontSize: 13, lineHeight: 16 },
  // As tall as a number and its time, so the list does not jump when they arrive.
  message: { minHeight: 57, fontSize: 16 },
  loading: { height: 57 },
  rule: { height: 1, marginTop: 8, marginHorizontal: -20 },
});
