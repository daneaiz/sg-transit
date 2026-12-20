import { router } from 'expo-router';
import { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View, useColorScheme } from 'react-native';
import { formatKm, mergeServices, stopServices, theme } from '@transport/shared';
import type { BusStop } from '@transport/shared';
import { useArrivals } from '../hooks/useArrivals';
import { useNow } from '../hooks/useNow';
import { nextPerService } from '../lib/nextPerService';
import { couldntUpdateLabel, stopTitle, timesGrey } from '../lib/stopView';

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
  const next = data ? nextPerService(mergeServices(data.services, stopServices[code]), now) : [];
  const line = data
    ? next.length > 0
      ? next.map((n) => `${n.service} ${n.label}`).join('  ·  ')
      : 'No buses due right now'
    : error
      ? "Couldn't load arrivals."
      : 'Loading…';

  return (
    <Pressable
      onPress={() => router.push(`/stop/${code}`)}
      accessibilityRole="button"
      accessibilityLabel={`${title}, stop ${code}${km !== undefined ? `, ${formatKm(km)} away` : ''}`}
      style={[styles.card, { backgroundColor: p.panel, borderColor: p.line }]}
    >
      <View style={styles.head}>
        <Text style={[styles.name, { color: p.ink }]} numberOfLines={1}>
          {title}
        </Text>
        {km !== undefined ? <Text style={{ color: p.mute }}>{formatKm(km)}</Text> : null}
      </View>
      <Text style={{ color: p.mute }}>
        {stop ? `${stop.code} · ${stop.road}` : code}
      </Text>
      <Text style={[styles.line, { color: data && !grey ? p.ink : p.mute }]} numberOfLines={2}>
        {line}
      </Text>
      {data && error ? (
        <Text style={{ color: p.mute, fontSize: 13 }}>{couldntUpdateLabel(now, lastSuccess)}</Text>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { marginHorizontal: 12, marginVertical: 6, padding: 12, borderWidth: 1, borderRadius: theme.radius, gap: 4 },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  name: { flex: 1, fontSize: 17, fontWeight: '700' },
  line: { fontSize: 15, marginTop: 4 },
});
