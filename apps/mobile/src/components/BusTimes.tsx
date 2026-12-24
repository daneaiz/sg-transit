import { StyleSheet, View } from 'react-native';
import { etaLabel, type NextBus, type ServiceRow } from '@transport/shared';
import { usePalette } from '../hooks/usePalette';
import { crowdLabel, deckLabel } from '../lib/stopView';
import { DeckIcon } from './ui/Icons';
import { Text } from './ui/Text';
import { Time } from './ui/Time';

/** A service's next three buses, each with its time, deck and anything unusual. `wide` when they have the row to themselves. */
export function BusTimes({ row, now, stale, wide }: { row: ServiceRow; now: number; stale: boolean; wide?: boolean }) {
  const p = usePalette();
  const buses = dueBuses(row, now);
  if (buses.length === 0) {
    return <Text style={[styles.idle, { color: p.mute }]}>{row.operating ? 'No estimate' : 'Not operating now'}</Text>;
  }
  return (
    <View accessible style={styles.buses}>
      {buses.map((x, i) => {
        const crowd = crowdLabel(x.bus.load);
        return (
          <View key={i} style={[styles.bus, wide ? styles.start : styles.centred]}>
            <Time label={x.label} strong={i === 0} old={stale} />
            <View style={[styles.deck, wide ? styles.deckWide : styles.centred]}>
              <DeckIcon type={x.bus.type} color={p.mute} />
              <Text style={[styles.small, { color: p.mute }]}>{deckLabel(x.bus.type)}</Text>
            </View>
            {crowd ? <Text style={[styles.small, styles.crowd, { color: p.ink }]}>{crowd}</Text> : null}
            {x.bus.wheelchair ? null : <Text style={[styles.small, { color: p.mute }]}>No wheelchair</Text>}
          </View>
        );
      })}
      {/* Keeps the columns lined up when fewer than three buses are due. */}
      {Array.from({ length: Math.max(0, 3 - buses.length) }, (_, i) => <View key={`gap-${i}`} style={styles.bus} />)}
    </View>
  );
}

const dueBuses = (row: ServiceRow, now: number) =>
  (row.operating ? row.next : [])
    .map((b) => ({ label: etaLabel(b.eta, now), bus: b }))
    .filter((x): x is { label: string; bus: NextBus } => x.label !== null);

const styles = StyleSheet.create({
  buses: { flex: 1, flexDirection: 'row' },
  bus: { flex: 1, gap: 1 },
  start: { alignItems: 'flex-start' },
  centred: { alignItems: 'center' },
  deck: { gap: 2 },
  deckWide: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  small: { fontSize: 14, lineHeight: 18 },
  crowd: { fontWeight: '700' },
  idle: { flex: 1, fontSize: 16 },
});
