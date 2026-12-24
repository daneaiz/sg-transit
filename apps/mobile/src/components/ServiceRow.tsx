import { StyleSheet, Text, View, useColorScheme } from 'react-native';
import { etaLabel, theme, type NextBus, type ServiceRow as Row } from '@transport/shared';
import { crowdLabel, deckLabel } from '../lib/stopView';
import { BusIcon } from './BusIcon';

/** One service at a stop: its number, then its next buses with their time, deck and anything unusual. */
export function ServiceRow({ row, now, stale, to }: { row: Row; now: number; stale: boolean; to?: string }) {
  const p = useColorScheme() === 'dark' ? theme.dark : theme.light;
  const buses = row.operating
    ? row.next
        .map((b) => ({ label: etaLabel(b.eta, now), bus: b }))
        .filter((x): x is { label: string; bus: NextBus } => x.label !== null)
    : [];
  return (
    <View accessible style={[styles.row, { borderBottomColor: p.line }]}>
      <View style={styles.serviceCol}>
        <Text style={[styles.service, { color: buses.length > 0 ? p.ink : p.mute }]}>{row.service}</Text>
        {to ? <Text style={[styles.to, { color: p.mute }]} numberOfLines={2}>to {to}</Text> : null}
      </View>
      {buses.length === 0 ? (
        <Text style={[styles.idle, { color: p.mute }]}>{row.operating ? 'No estimate' : 'Not operating now'}</Text>
      ) : (
        <View style={styles.buses}>
          {buses.map((x, i) => <Bus key={i} label={x.label} bus={x.bus} stale={stale} />)}
          {/* Keeps the columns lined up when fewer than three buses are due. */}
          {Array.from({ length: Math.max(0, 3 - buses.length) }, (_, i) => <View key={`gap-${i}`} style={styles.gap} />)}
        </View>
      )}
    </View>
  );
}

function Bus({ label, bus, stale }: { label: string; bus: NextBus; stale: boolean }) {
  const p = useColorScheme() === 'dark' ? theme.dark : theme.light;
  const arriving = label === 'Arr' && !stale;
  const fill = arriving ? theme.arriving : p.panel;
  const ink = arriving ? theme.onAccent : stale ? p.mute : p.ink;
  const soft = arriving ? theme.onAccent : p.mute;
  const crowd = crowdLabel(bus.load);
  return (
    <View style={[styles.bus, { backgroundColor: fill }]}>
      <Text style={[styles.time, { color: ink }]}>{label}</Text>
      <BusIcon type={bus.type} color={soft} windows={fill} />
      <Text style={[styles.small, { color: soft }]}>{deckLabel(bus.type)}</Text>
      {crowd ? <Text style={styles.crowd}>{crowd}</Text> : null}
      {bus.wheelchair ? null : <Text style={[styles.small, { color: soft }]}>No wheelchair</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 10, paddingHorizontal: 16, borderBottomWidth: StyleSheet.hairlineWidth },
  serviceCol: { width: 72 },
  service: { fontSize: 22, fontWeight: '800' },
  to: { fontSize: 12 },
  buses: { flex: 1, flexDirection: 'row', gap: 8 },
  gap: { flex: 1, paddingHorizontal: 4 },
  bus: { flex: 1, alignItems: 'center', gap: 2, paddingHorizontal: 4, paddingVertical: 8, borderRadius: theme.radius },
  time: { fontSize: 17, lineHeight: 22, fontWeight: '700', fontVariant: ['tabular-nums'] },
  small: { fontSize: 12, lineHeight: 16, fontWeight: '600', textAlign: 'center' },
  crowd: {
    paddingHorizontal: 6, borderRadius: 4, overflow: 'hidden', fontSize: 12, lineHeight: 18, fontWeight: '700',
    color: theme.onAccent, backgroundColor: theme.highlight,
  },
  idle: { flex: 1, fontSize: 15 },
});
