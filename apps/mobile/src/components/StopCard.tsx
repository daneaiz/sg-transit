import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View, useColorScheme } from 'react-native';
import { formatKm, mergeServices, stopServices, theme } from '@transport/shared';
import type { BusStop } from '@transport/shared';
import { useArrivals } from '../hooks/useArrivals';
import { useNow } from '../hooks/useNow';
import { nextPerService } from '../lib/nextPerService';

export function StopCard({ stop, km }: { stop: BusStop; km?: number }) {
  const p = useColorScheme() === 'dark' ? theme.dark : theme.light;
  const { data, error } = useArrivals(stop.code);
  const now = useNow();
  const next = data ? nextPerService(mergeServices(data.services, stopServices[stop.code]), now) : [];
  const line = data
    ? next.length > 0
      ? next.map((n) => `${n.service} ${n.label}`).join('  ·  ')
      : 'No buses due right now'
    : error
      ? "Couldn't load arrivals."
      : 'Loading…';

  return (
    <Pressable
      onPress={() => router.push(`/stop/${stop.code}`)}
      accessibilityRole="button"
      accessibilityLabel={`${stop.name}, stop ${stop.code}${km !== undefined ? `, ${formatKm(km)} away` : ''}`}
      style={[styles.card, { backgroundColor: p.panel, borderColor: p.line }]}
    >
      <View style={styles.head}>
        <Text style={[styles.name, { color: p.ink }]} numberOfLines={1}>
          {stop.name}
        </Text>
        {km !== undefined ? <Text style={{ color: p.mute }}>{formatKm(km)}</Text> : null}
      </View>
      <Text style={{ color: p.mute }}>
        {stop.code} · {stop.road}
      </Text>
      <Text style={[styles.line, { color: data ? p.ink : p.mute }]} numberOfLines={2}>
        {line}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { marginHorizontal: 12, marginVertical: 6, padding: 12, borderWidth: 1, borderRadius: theme.radius, gap: 4 },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  name: { flex: 1, fontSize: 17, fontWeight: '700' },
  line: { fontSize: 15, marginTop: 4 },
});
