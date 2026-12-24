import { router } from 'expo-router';
import { useEffect } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, useColorScheme } from 'react-native';
import { formatKm, mergeServices, stopServices, stops, theme } from '@transport/shared';
import type { BusStop } from '@transport/shared';
import { useArrivals } from '../hooks/useArrivals';
import { useNow } from '../hooks/useNow';
import { usePins } from '../hooks/usePins';
import { nextPerService } from '../lib/nextPerService';
import { pinnedFirst } from '../lib/pins';
import { couldntUpdateLabel, rowLabels, stopTitle, timesGrey } from '../lib/stopView';
import { PinIcon } from './PinIcon';

/** Pass `stop`, or `code` alone for a saved stop that is no longer in stops.json. */
export function StopCard({
  stop,
  code: codeProp,
  km,
  refreshToken,
}: {
  stop?: BusStop;
  code?: string;
  km?: number;
  /** Change this value to force an immediate refresh (pull-to-refresh). */
  refreshToken?: number;
}) {
  const code = stop?.code ?? codeProp ?? '';
  const title = stopTitle(stop, code);
  const p = useColorScheme() === 'dark' ? theme.dark : theme.light;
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
  const message = data ? 'No buses due right now' : error ? "Couldn't load arrivals." : 'Loading…';

  return (
    <Pressable
      onPress={() => router.push(`/stop/${code}`)}
      accessibilityRole="button"
      accessibilityLabel={`${title}, stop ${code}${km !== undefined ? `, ${formatKm(km)} away` : ''}. ${spoken || message}`}
      style={[styles.card, { borderColor: p.line }]}
    >
      <View style={styles.head}>
        <Text style={[styles.name, { color: p.ink }]} numberOfLines={1}>
          {title}
        </Text>
        {side ? <Text style={[styles.side, { color: p.mute }]} numberOfLines={1}>{side}</Text> : null}
      </View>
      {next.length > 0 ? (
        // Runs to the screen edges, so a cut-off box shows there is more to swipe to.
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.strip} contentContainerStyle={styles.times}>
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
        </ScrollView>
      ) : (
        <Text style={[styles.message, { color: p.mute }]}>{message}</Text>
      )}
      {data && error ? (
        <Text style={{ color: p.mute, fontSize: 13 }}>{couldntUpdateLabel(now, lastSuccess)}</Text>
      ) : null}
    </Pressable>
  );
}

/** One bus number and its time; green while the bus is arriving, unless the time may be out of date. */
function BusTime({ service, label, to, pinned, grey }: {
  service: string; label: string; to?: string; pinned: boolean; grey: boolean;
}) {
  const p = useColorScheme() === 'dark' ? theme.dark : theme.light;
  const arriving = label === 'Arr' && !grey;
  const ink = arriving ? theme.onAccent : p.ink;
  return (
    <View style={[styles.time, { backgroundColor: arriving ? theme.arriving : p.panel }]}>
      <View style={styles.number}>
        {pinned ? <PinIcon color={grey ? p.mute : ink} filled /> : null}
        <Text style={[styles.service, { color: grey ? p.mute : ink }]}>{service}</Text>
      </View>
      <Text style={[styles.eta, { color: arriving ? ink : p.mute }]}>{label}</Text>
      {to ? <Text style={[styles.to, { color: arriving ? ink : p.mute }]} numberOfLines={1}>to {to}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    paddingHorizontal: 16, paddingVertical: 14, gap: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  name: { flex: 1, fontSize: 17, fontWeight: '700' },
  side: { flexShrink: 1, fontSize: 14 },
  strip: { marginHorizontal: -16 },
  times: { gap: 8, paddingHorizontal: 16 },
  time: { minWidth: 68, maxWidth: 140, minHeight: 56, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12, paddingVertical: 8, borderRadius: theme.radius },
  number: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  service: { fontSize: 18, lineHeight: 22, fontWeight: '800' },
  eta: { fontSize: 14, lineHeight: 18, fontWeight: '600' },
  to: { fontSize: 12, lineHeight: 16 },
  // As tall as a bus time, so the list does not jump when times arrive.
  message: { fontSize: 15, minHeight: 56, paddingTop: 4 },
});
