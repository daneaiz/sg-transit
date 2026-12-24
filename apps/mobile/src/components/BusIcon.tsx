import { StyleSheet, View } from 'react-native';
import type { NextBus } from '@transport/shared';

/** A side-on bus: one row of windows, or two for a double decker; a bendy bus is longer with a joint. */
export function BusIcon({ type, color, windows }: { type: NextBus['type']; color: string; windows: string }) {
  const decks = type === 'DD' ? 2 : 1;
  const panes = type === 'BD' ? 5 : 3;
  return (
    <View style={styles.bus}>
      <View style={[styles.body, { backgroundColor: color }]}>
        {Array.from({ length: decks }, (_, d) => (
          <View key={d} style={styles.deck}>
            {Array.from({ length: panes }, (_, i) => (
              <View
                key={i}
                style={[styles.pane, { backgroundColor: windows }, type === 'BD' && i === 2 && styles.joint]}
              />
            ))}
          </View>
        ))}
      </View>
      <View style={styles.wheels}>
        <View style={[styles.wheel, { backgroundColor: color }]} />
        <View style={[styles.wheel, { backgroundColor: color }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  // Tall enough for two decks, so single deckers stand on the same line.
  bus: { height: 22, justifyContent: 'flex-end' },
  body: { borderRadius: 3, paddingHorizontal: 3, paddingTop: 3, paddingBottom: 4, gap: 2 },
  deck: { flexDirection: 'row', gap: 2 },
  pane: { width: 5, height: 4, borderRadius: 1 },
  joint: { width: 1 },
  wheels: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 4, marginTop: -2 },
  wheel: { width: 5, height: 5, borderRadius: 2.5 },
});
