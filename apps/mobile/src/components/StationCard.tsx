import { ScrollView, StyleSheet, View } from 'react-native';
import { formatKm, theme, type Point } from '@transport/shared';
import { usePalette } from '../hooks/usePalette';
import { lightApp } from '../lib/flavour';
import { exitsFrom, findStation } from '../lib/stationMap';
import { LineTag } from './ui/Plate';
import { Text } from './ui/Text';

/** With this many numbers, a long name needs the room that the count of exits takes. */
const MANY = 3;

/** A station's name, its number on each line, and its exits: the closest first when the rider is around. */
export function StationCard({ name, me }: { name: string; me: Point | null | undefined }) {
  const p = usePalette();
  const codes = findStation(name)?.codes ?? [];
  const exits = exitsFrom(name, me);
  const count = `${exits.length} ${exits.length === 1 ? 'exit' : 'exits'}`;
  return (
    <View style={styles.card}>
      <View style={styles.head} accessible accessibilityRole="header" accessibilityLabel={`${name} station, ${codes.join(', ')}. ${count}`}>
        <Text style={[styles.name, { color: p.ink }]} numberOfLines={1}>{name} Stn</Text>
        {codes.map((code) => <LineTag key={code} line={code} />)}
        {exits.length > 0 && codes.length < MANY ? <Text style={[styles.count, { color: p.mute }]}>{count}</Text> : null}
      </View>
      {exits.length > 0 ? (
        // Runs to the screen edges, so a cut-off exit shows there is more to swipe to.
        <ScrollView
          horizontal alwaysBounceHorizontal={false} showsHorizontalScrollIndicator={false}
          style={styles.strip} contentContainerStyle={styles.exits}
        >
          {exits.map((e) => (
            <View
              key={e.code} style={e.km !== undefined && styles.exit} accessible
              accessibilityLabel={`Exit ${e.code}${e.km !== undefined ? `, ${formatKm(e.km)} away` : ''}`}
            >
              <View style={[styles.badge, { backgroundColor: lightApp ? p.button : theme.accent }]}>
                <Text style={[styles.letter, { color: lightApp ? p.onButton : theme.map.ink }]}>{e.code}</Text>
              </View>
              {e.km !== undefined ? <Text style={[styles.far, { color: p.ink }]}>{formatKm(e.km)}</Text> : null}
            </View>
          ))}
        </ScrollView>
      ) : (
        <Text style={[styles.none, { color: p.mute }]}>No exits listed for this one.</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { paddingHorizontal: 20, paddingTop: 16, gap: 8 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  name: { flexShrink: 1, marginRight: 3, fontSize: 17, fontWeight: '600' },
  count: { marginLeft: 'auto', paddingLeft: 6, fontSize: 15 },
  strip: { marginHorizontal: -20 },
  exits: { gap: 10, paddingHorizontal: 20 },
  exit: { minWidth: 58, gap: 5 },
  badge: { alignSelf: 'flex-start', minWidth: 27, height: 27, paddingHorizontal: 5, borderRadius: 6, alignItems: 'center', justifyContent: 'center' },
  letter: { fontSize: 17, lineHeight: 22, fontWeight: '700' },
  far: { fontSize: 15, lineHeight: 20, fontWeight: '500' },
  none: { minHeight: 57, fontSize: 16 },
});
