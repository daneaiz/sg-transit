import { StyleSheet, Text, View, useColorScheme } from 'react-native';
import { etaLabel, theme, type ServiceRow as Row } from '@transport/shared';
import { loadGlyph } from '../lib/stopView';

export function ServiceRow({ row, now, stale }: { row: Row; now: number; stale: boolean }) {
  const p = useColorScheme() === 'dark' ? theme.dark : theme.light;
  const buses = row.operating
    ? row.next
        .map((b) => ({ label: etaLabel(b.eta, now), bus: b }))
        .filter((x): x is { label: string; bus: Row['next'][number] } => x.label !== null)
    : [];
  const wheelchair = buses.some((x) => x.bus.wheelchair);
  return (
    <View style={[styles.row, { borderBottomColor: p.line }]}>
      <Text style={[styles.service, { color: p.ink }]}>{row.service}</Text>
      {buses.length === 0 ? (
        <Text style={[styles.idle, { color: p.mute }]}>{row.operating ? 'No estimate' : 'Not operating now'}</Text>
      ) : (
        <View style={styles.times}>
          {buses.map((x, i) => (
            <Text key={i} style={[styles.time, { color: stale ? p.mute : p.ink }]}>
              {x.label} {loadGlyph(x.bus.load)}
            </Text>
          ))}
          {wheelchair ? <Text style={{ color: stale ? p.mute : p.ink }}>♿</Text> : null}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, paddingHorizontal: 16, borderBottomWidth: StyleSheet.hairlineWidth },
  service: { width: 64, fontSize: 20, fontWeight: '700' },
  times: { flex: 1, flexDirection: 'row', gap: 16, alignItems: 'center', flexWrap: 'wrap' },
  time: { fontSize: 17, fontVariant: ['tabular-nums'] },
  idle: { flex: 1, fontSize: 15 },
});
