import { Marker } from '@maplibre/maplibre-react-native';
import { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { distanceKm, theme, type Point } from '@transport/shared';
import { useGlide } from '../hooks/useGlide';
import { usePalette } from '../hooks/usePalette';
import { MOVE_MS, QUICK_MS, SETTLE, SPOT_MS } from '../lib/motion';
import { BusIcon } from './ui/Icons';

/** Further than a bus goes between two updates: this is the next bus, not the same one. */
const JUMP_KM = 1.5;

/** A bus on a map: a blue dot like the rider's, its light pulsing, under a pin with a bus on it. Glides as it moves, and fades when it is lost, found, or another bus takes its place. */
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
        <Animated.View style={[styles.all, { opacity: light }]}>
          <Halo />
          <View style={styles.stem} />
          <View style={styles.dot} />
          <View style={[styles.head, { borderColor: p.bg }]}><BusIcon size={19} color="#ffffff" /></View>
        </Animated.View>
      </View>
    </Marker>
  );
}

/** The light around the dot, slowly growing and shrinking. Still with Reduce Motion. */
function Halo() {
  const still = useReducedMotion();
  const [beat] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (still) return;
    const to = (toValue: number) => Animated.timing(beat, { toValue, duration: BEAT_MS, easing: Easing.inOut(Easing.quad), useNativeDriver: true });
    const run = Animated.loop(Animated.sequence([to(1), to(0)]));
    run.start();
    return () => {
      run.stop();
      beat.setValue(0);
    };
  }, [still, beat]);
  const [scale] = useState(() => beat.interpolate({ inputRange: [0, 1], outputRange: [1, 0.62] }));
  const [opacity] = useState(() => beat.interpolate({ inputRange: [0, 1], outputRange: [0.35, 0.6] }));
  return <Animated.View style={[styles.halo, { opacity, transform: [{ scale }] }]} />;
}

const BEAT_MS = 900;
const WIDTH = 52;
/** From the bus's place up to the top of its pin, and as much below, as the map centres the box on the place. */
const UP = 47;
const HALO = 50;
const DOT = 22;
const HEAD = 38;
const STEM = 4;

const styles = StyleSheet.create({
  // Always this size, so the map can place it.
  box: { width: WIDTH, height: UP * 2 },
  all: { width: WIDTH, height: UP * 2 },
  halo: { position: 'absolute', left: (WIDTH - HALO) / 2, top: UP - HALO / 2, width: HALO, height: HALO, borderRadius: HALO / 2, backgroundColor: theme.comingPale },
  stem: { position: 'absolute', left: (WIDTH - STEM) / 2, top: HEAD - 4, width: STEM, height: UP - HEAD + 4, backgroundColor: theme.coming },
  // As big as the rider's.
  dot: {
    position: 'absolute', left: (WIDTH - DOT) / 2, top: UP - DOT / 2, width: DOT, height: DOT, borderRadius: DOT / 2,
    backgroundColor: theme.coming, borderWidth: 3, borderColor: '#ffffff',
  },
  // As big as a stop's.
  head: {
    position: 'absolute', left: (WIDTH - HEAD) / 2, top: 0, width: HEAD, height: HEAD, borderRadius: HEAD / 2,
    alignItems: 'center', justifyContent: 'center', backgroundColor: theme.coming, borderWidth: 2.7,
  },
});
