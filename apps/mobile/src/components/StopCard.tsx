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
  const side = km !== undefined ? formatKm(km) : stop?.road;
  const message = data ? 'No buses due right now' : error ? "Couldn't load arrivals." : 'Loading…';

  return (
    <Pressable
      onPress={() => router.push(`/stop/${code}`)}
      accessibilityRole="button"
      accessibilityLabel={`${title}, stop ${code}${km !== undefined ? `, ${formatKm(km)} away` : ''}`}
      style={[styles.card, { borderColor: p.line }]}
    >
      <View style={styles.head}>
        <Text style={[styles.name, { color: p.ink }]} numberOfLines={1}>
          {title}
        </Text>
        {side ? <Text style={[styles.side, { color: p.mute }]} numberOfLines={1}>{side}</Text> : null}
      </View>
      <Text style={[styles.line, { color: p.mute }]} numberOfLines={2}>
        {next.length > 0
          ? next.map((n, i) => (
              <Text key={`${n.service}-${i}`}>
                {i > 0 ? '    ' : ''}
                <Text style={[styles.service, !grey && { color: p.ink }]}>{n.service}</Text>
                {/* Non-breaking spaces keep a time on the same line as its bus number. */}
                {`\u00A0${n.label.replace(' ', '\u00A0')}`}
              </Text>
            ))
          : message}
      </Text>
      {data && error ? (
        <Text style={{ color: p.mute, fontSize: 13 }}>{couldntUpdateLabel(now, lastSuccess)}</Text>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    minHeight: 80, justifyContent: 'center', paddingHorizontal: 16, paddingVertical: 12, gap: 6,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  name: { flex: 1, fontSize: 17, fontWeight: '700' },
  side: { flexShrink: 1, fontSize: 14 },
  line: { fontSize: 15, lineHeight: 21 },
  service: { fontWeight: '700' },
});
