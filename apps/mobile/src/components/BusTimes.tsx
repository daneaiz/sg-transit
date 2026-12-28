import { StyleSheet, View } from 'react-native';
import { etaLabel, type NextBus, type ServiceRow } from '@transport/shared';
import { usePalette } from '../hooks/usePalette';
import { crowdLabel, deckLabel } from '../lib/stopView';
import { DeckIcon } from './ui/Icons';
import { Text } from './ui/Text';
import { Time } from './ui/Time';

/** A service's next three buses side by side, each with its time, deck and anything unusual. */
export function BusTimes({ row, now, stale }: { row: ServiceRow; now: number; stale: boolean }) {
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
          <View key={i} style={styles.bus}>
            <View style={styles.time}>
              <Time label={x.label} size="medium" strong={i === 0} old={stale} />
              {crowd ? <Text style={[styles.crowd, { color: stale ? p.mute : p.ink }]}>{crowd}</Text> : null}
            </View>
            <View style={styles.deck}>
              <DeckIcon type={x.bus.type} color={p.mute} />
              <Text style={[styles.small, { color: p.mute }]}>{deckLabel(x.bus.type)}</Text>
            </View>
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
  buses: { flexGrow: 1, flexDirection: 'row', gap: 8 },
  bus: { flex: 1, alignItems: 'flex-start', gap: 2 },
  // The crowd goes below when the letters are set large.
  time: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 5 },
  crowd: { fontSize: 13, lineHeight: 18, fontWeight: '600' },
  // Clear of the green "Arr" label. The same under every time, so the row keeps its height when a bus arrives.
  deck: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 4 },
  small: { fontSize: 14, lineHeight: 18 },
  idle: { fontSize: 16 },
});
