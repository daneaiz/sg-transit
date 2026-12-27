import { Marker } from '@maplibre/maplibre-react-native';
import { useEffect, useState } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { distanceKm, type Point } from '@transport/shared';
import { useGlide } from '../hooks/useGlide';
import { usePalette } from '../hooks/usePalette';
import { MOVE_MS, QUICK_MS, SETTLE, SPOT_MS } from '../lib/motion';
import { BusIcon } from './ui/Icons';
import { Text } from './ui/Text';

/** Further than a bus goes between two updates: this is the next bus, not the same one. */
const JUMP_KM = 1.5;

/** A bus on a map, by its number. Glides as it moves, and fades when it is lost, found, or another bus takes its place. */
export function BusMark({ service, at }: { service: string; at: Point | null }) {
  const [place, setPlace] = useState(at);
  const other = at !== null && place !== null && distanceKm(place, at) > JUMP_KM;
  if (at !== null && at !== place && !other) setPlace(at);
  // The one before fades out where it was first.
  useEffect(() => {
    if (!other) return;
    const id = setTimeout(() => setPlace(at), QUICK_MS);
    return () => clearTimeout(id);
  }, [other, at]);
  return place ? <Mark service={service} at={place} shown={at !== null && !other} /> : null;
}

function Mark({ service, at, shown }: { service: string; at: Point; shown: boolean }) {
  const p = usePalette();
  const { lat, lng } = useGlide(at, SPOT_MS, JUMP_KM);
  const [light] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const run = Animated.timing(light, { toValue: shown ? 1 : 0, duration: shown ? MOVE_MS : QUICK_MS, easing: SETTLE, useNativeDriver: true });
    run.start();
    return () => run.stop();
  }, [light, shown]);
  return (
    <Marker id="bus" lngLat={[lng, lat]} anchor="center">
      <View style={styles.box} pointerEvents="none" accessible={shown} accessibilityLabel={`Bus ${service} is here`}>
        <Animated.View style={[styles.plate, { backgroundColor: p.button, borderColor: p.bg, opacity: light }]}>
          <BusIcon size={15} color={p.onButton} />
          <Text condensed numberOfLines={1} style={[styles.number, { color: p.onButton }]}>{service}</Text>
        </Animated.View>
      </View>
    </Marker>
  );
}

const styles = StyleSheet.create({
  // Always this size, so the map can place it.
  box: { width: 84, height: 30, alignItems: 'center', justifyContent: 'center' },
  plate: { flexDirection: 'row', alignItems: 'center', gap: 4, height: 28, paddingHorizontal: 6, borderRadius: 7, borderWidth: 2 },
  number: { fontSize: 16, lineHeight: 21 },
});
