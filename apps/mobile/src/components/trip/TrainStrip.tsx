import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { theme, type TripLeg } from '@transport/shared';
import { lineColor } from '../../lib/tripPlanner';
import { stripWindow } from '../../lib/rideView';
import { Text } from '../ui/Text';

/** The stations around the train on a straight line, as above a train's doors. Stands in for the map underground. */
export function TrainStrip({ leg, km, reached }: { leg: TripLeg; km: number; reached: number }) {
  const [width, setWidth] = useState(0);
  const { from, shown, at } = stripWindow(leg, km, reached);
  const gap = width / shown.length;
  return (
    <View
      accessible
      accessibilityLabel={`At or just past ${leg.stops[reached].name}`}
      style={styles.strip}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
    >
      <View style={styles.row}>
        <View style={[styles.line, { backgroundColor: lineColor(leg.service) }]} />
        {shown.map((s, i) => (
          <View key={from + i} style={styles.station}>
            <View style={[styles.dot, from + i <= reached && { backgroundColor: theme.accent }]} />
            <Text style={[styles.name, from + i === reached && styles.current]} numberOfLines={2}>{s.name}</Text>
          </View>
        ))}
        {width > 0 ? (
          <View style={[styles.halo, { left: gap * (at + 0.5) - HALO / 2 }]}>
            <View style={styles.train} />
          </View>
        ) : null}
      </View>
    </View>
  );
}

const HALO = 44;
const DOT = 26;

const styles = StyleSheet.create({
  strip: { flex: 1, justifyContent: 'center', overflow: 'hidden', backgroundColor: theme.map.ground },
  row: { flexDirection: 'row' },
  line: { position: 'absolute', left: 0, right: 0, top: DOT / 2 - 5, height: 10 },
  station: { flex: 1, alignItems: 'center', gap: 10 },
  dot: { width: DOT, height: DOT, borderRadius: DOT / 2, borderWidth: 4, borderColor: theme.map.ink, backgroundColor: '#ffffff' },
  name: { paddingHorizontal: 2, color: theme.map.ink, fontSize: 14, lineHeight: 17, fontWeight: '500', textAlign: 'center' },
  current: { fontWeight: '700' },
  halo: {
    position: 'absolute', top: (DOT - HALO) / 2, width: HALO, height: HALO, borderRadius: HALO / 2,
    alignItems: 'center', justifyContent: 'center', backgroundColor: '#e1453540',
  },
  train: { width: 20, height: 20, borderRadius: 10, borderWidth: 3, borderColor: '#ffffff', backgroundColor: theme.alert },
});
