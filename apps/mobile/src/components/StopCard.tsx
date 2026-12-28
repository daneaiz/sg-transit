import { router } from 'expo-router';
import { useEffect } from 'react';
import { ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { formatKm, mergeServices, stopServices, stops } from '@transport/shared';
import type { BusStop } from '@transport/shared';
import { useArrivals } from '../hooks/useArrivals';
import { useNotice } from '../hooks/useNotice';
import { useNow } from '../hooks/useNow';
import { usePalette } from '../hooks/usePalette';
import { usePins } from '../hooks/usePins';
import { nextPerService } from '../lib/nextPerService';
import { splitPinned } from '../lib/pins';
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
  style,
}: {
  stop?: BusStop;
  code?: string;
  km?: number;
  /** Change this value to force an immediate refresh (pull-to-refresh). */
  refreshToken?: number;
  /** Not in a list, so no line below it. */
  alone?: boolean;
  style?: StyleProp<ViewStyle>;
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
  const { block, rest } = splitPinned(
    nextPerService(rows, now).map((n) => ({ ...n, pinned: pinned(rows[n.index]) })),
    (n) => n.pinned,
  );
  const next = [...block, ...rest].map((n) => n.item);
  const time = ({ item: n, pin }: (typeof block)[number]) => (
    <BusTime
      key={labels[n.index].key}
      service={n.service}
      label={n.label}
      to={labels[n.index].to}
      pinned={n.pinned}
      pin={pin}
      grey={grey}
    />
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
      style={[styles.card, style]}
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
          {block.length > 0 ? <View style={[styles.block, { backgroundColor: p.block }]}>{block.map(time)}</View> : null}
          {rest.map(time)}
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
function BusTime({ service, label, to, pinned, pin, grey }: {
  service: string; label: string; to?: string; pinned: boolean;
  /** One pin stands for all the pinned ones. */
  pin: boolean;
  grey: boolean;
}) {
  const p = usePalette();
  return (
    <View style={[styles.time, pinned && styles.inBlock]}>
      <View style={styles.number}>
        <Plate label={service} faint={grey} />
        {pin ? <PinIcon color={p.ink} filled /> : null}
      </View>
      <Time label={label} old={grey} />
      {to ? <Text style={[styles.to, { color: p.mute }]} numberOfLines={1}>to {to}</Text> : null}
    </View>
  );
}

/** How far the block reaches around the pinned times. */
const BLOCK = { x: 10, y: 8 };

const styles = StyleSheet.create({
  card: { paddingHorizontal: 20, paddingTop: 16, gap: 8 },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 12 },
  name: { flex: 1, fontSize: 17, fontWeight: '600' },
  side: { flexShrink: 1, fontSize: 15 },
  // The room above and below the times is for the block behind the pinned ones.
  strip: { marginHorizontal: -20, marginTop: -4, marginBottom: -BLOCK.y },
  times: { gap: 10, paddingHorizontal: 20, paddingVertical: BLOCK.y },
  // Only as tall as its own times: another bus may have a line more.
  block: {
    flexDirection: 'row', alignSelf: 'flex-start', gap: 10, borderRadius: 10, paddingHorizontal: BLOCK.x, paddingVertical: BLOCK.y,
    marginLeft: -BLOCK.x, marginRight: 4, marginVertical: -BLOCK.y,
  },
  time: { minWidth: 64, maxWidth: 130, alignItems: 'flex-start', gap: 5 },
  inBlock: { minWidth: 50 },
  number: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  to: { fontSize: 13, lineHeight: 16 },
  // As tall as a number and its time, so the list does not jump when they arrive.
  message: { minHeight: 61, fontSize: 16 },
  loading: { height: 61 },
  rule: { height: 1, marginTop: 8, marginHorizontal: -20 },
});
