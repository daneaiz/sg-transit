import { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import { theme, type TripLeg } from '@transport/shared';
import { useMapLook } from '../../hooks/useMapLook';
import { lineColor } from '../../lib/tripPlanner';
import { stripWindow } from '../../lib/rideView';
import { Glow } from '../ui/Glow';
import { Text } from '../ui/Text';

/** The stations around the train on a straight line, as above a train's doors. Stands in for the map underground. */
export function TrainStrip({ leg, km, reached }: { leg: TripLeg; km: number; reached: number }) {
  const { colors } = useMapLook();
  const [width, setWidth] = useState(0);
  const { from, shown, at } = stripWindow(leg, km, reached);
  const gap = width / shown.length;
  return (
    <View
      accessible
      accessibilityLabel={`At or just past ${leg.stops[reached].name}`}
      style={[styles.strip, { backgroundColor: colors.ground }]}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
    >
      <View style={styles.row}>
        <View style={[styles.line, { backgroundColor: lineColor(leg.service) }]} />
        {shown.map((s, i) => (
          <View key={from + i} style={styles.station}>
            <View>
              {from + i <= reached ? <Glow size={DOT} /> : null}
              <View style={[styles.dot, { borderColor: theme.map.edge }, from + i <= reached && { backgroundColor: theme.accent }]} />
            </View>
            <Text style={[styles.name, { color: colors.ink }, from + i === reached && styles.current]} numberOfLines={2}>{s.name}</Text>
          </View>
        ))}
        {width > 0 ? (
          <Train key={from} x={gap * (at + 0.5) - HALO / 2} />
        ) : null}
      </View>
    </View>
  );
}

/** The train, gliding on to each new place. Mounted afresh when the stations shown move along. */
function Train({ x }: { x: number }) {
  const [at] = useState(() => new Animated.Value(x));
  useEffect(() => {
    Animated.timing(at, { toValue: x, duration: GLIDE_MS, easing: Easing.linear, useNativeDriver: true }).start();
  }, [at, x]);
  return <Animated.View style={[styles.halo, { transform: [{ translateX: at }] }]}><View style={styles.train} /></Animated.View>;
}

/** About as long as until the next place is known, so that it hardly stops. */
const GLIDE_MS = 950;
const HALO = 44;
const DOT = 26;

const styles = StyleSheet.create({
  strip: { flex: 1, justifyContent: 'center', overflow: 'hidden' },
  row: { flexDirection: 'row' },
  line: { position: 'absolute', left: 0, right: 0, top: DOT / 2 - 5, height: 10 },
  station: { flex: 1, alignItems: 'center', gap: 10 },
  dot: { width: DOT, height: DOT, borderRadius: DOT / 2, borderWidth: 4, backgroundColor: '#ffffff' },
  name: { paddingHorizontal: 2, fontSize: 14, lineHeight: 17, fontWeight: '500', textAlign: 'center' },
  current: { fontWeight: '700' },
  halo: {
    position: 'absolute', left: 0, top: (DOT - HALO) / 2, width: HALO, height: HALO, borderRadius: HALO / 2,
    alignItems: 'center', justifyContent: 'center', backgroundColor: '#e1453540',
  },
  train: { width: 20, height: 20, borderRadius: 10, borderWidth: 3, borderColor: '#ffffff', backgroundColor: theme.alert },
});
