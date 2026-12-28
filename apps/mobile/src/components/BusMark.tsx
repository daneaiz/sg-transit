import { GeoJSONSource, Layer, Marker } from '@maplibre/maplibre-react-native';
import { useEffect, useMemo, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { busKm, distanceKm, theme, wayFrom, type Point, type TripLeg } from '@transport/shared';
import type { Left } from '../hooks/useLeftBus';
import { useBusMove } from '../hooks/useBusMove';
import { usePalette } from '../hooks/usePalette';
import { linesGeoJSON } from '../lib/mapData';
import type { LeftBus } from '../lib/leftBus';
import { BUS_WAY } from '../lib/mapLayers';
import { MOVE_MS, QUICK_MS, SETTLE } from '../lib/motion';
import { BusIcon } from './ui/Icons';

/** Further than a bus goes between two updates: this is the next bus, not the same one. */
const JUMP_KM = 1.5;

type Props = {
  service: string;
  /** Changes when `at` is about another bus. */
  turn: number;
  at: Point | null;
  /** When it reaches the stop, in ms since the epoch. */
  eta: number;
  /** Its way to the stop, from the start of its route, and about how much of that is left, by the time it takes. */
  line: TripLeg | null;
  guessKm: number;
  /** The map layer its way goes under. */
  under: string;
};

/** A bus on a map: a blue dot like the rider's, its light pulsing, under a pin with a bus on it. With a line to the stop, along its route. Creeps along that between updates, at the pace that gets it there on time, and fades when it is lost, found, or another bus takes its place. */
export function BusMark({ at, turn, ...rest }: Props) {
  const [last, setLast] = useState({ at, turn });
  const place = last.at;
  const other = place !== null && (turn !== last.turn || (at !== null && distanceKm(place, at) > JUMP_KM));
  if (at !== null && at !== place && !other) setLast({ at, turn });
  // The one before fades out where it was first.
  useEffect(() => {
    if (!other) return;
    const id = setTimeout(() => setLast({ at, turn }), QUICK_MS);
    return () => clearTimeout(id);
  }, [other, at, turn]);
  return place ? <Mark key={last.turn} {...rest} at={place} shown={at !== null && !other} /> : null;
}

/** A bus that has just left the stop: grey and without a light, going on along its route. Fades in once found, and out once far enough away, or when another one leaves. */
export function LeftMark({ service, id, at, leg, end }: Left & { service: string }) {
  const [last, setLast] = useState<Left>({ id, at, leg, end });
  const other = id !== last.id && last.at !== null;
  if (at !== null && at !== last.at && !other) setLast({ id, at, leg, end });
  // The one before fades out where it was first.
  useEffect(() => {
    if (!other) return;
    const timer = setTimeout(() => setLast({ id, at, leg, end }), QUICK_MS);
    return () => clearTimeout(timer);
  }, [other, id, at, leg, end]);
  return last.at ? <LeftPin key={last.id} service={service} at={last.at} leg={last.leg} end={last.end} shown={at !== null && !other} /> : null;
}

function LeftPin({ service, at, leg, end, shown }: Omit<Left, 'id' | 'at'> & { service: string; at: LeftBus; shown: boolean }) {
  const { here } = useBusMove(leg, at, at.km, end, JUMP_KM);
  return <BusPin id="bus-left" label={`Bus ${service} just left`} here={here} shown={shown} gone />;
}

function Mark({ service, at, eta, line, guessKm, under, shown }: Omit<Props, 'turn'> & { at: Point; shown: boolean }) {
  const reported = useMemo(() => line && busKm(line, at, guessKm), [line, at, guessKm]);
  const { here, km } = useBusMove(line, at, reported, eta, JUMP_KM);
  return (
    <>
      <Way from={here} km={km} line={line} under={under} shown={shown} />
      <BusPin id="bus" label={`Bus ${service} is here`} here={here} shown={shown} />
    </>
  );
}

function BusPin({ id, label, here, shown, gone = false }: { id: string; label: string; here: Point; shown: boolean; gone?: boolean }) {
  const p = usePalette();
  const color = { backgroundColor: gone ? theme.gone : theme.coming };
  const [light] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const run = Animated.timing(light, { toValue: shown ? 1 : 0, duration: shown ? MOVE_MS : QUICK_MS, easing: SETTLE, useNativeDriver: true });
    run.start();
    return () => run.stop();
  }, [light, shown]);
  return (
    <Marker id={id} lngLat={[here.lng, here.lat]} anchor="center">
      <View style={styles.box} pointerEvents="none" accessible={shown} accessibilityLabel={label}>
        <Animated.View style={[styles.all, { opacity: light }]}>
          {gone ? null : <Halo />}
          <View style={[styles.stem, color]} />
          <View style={[styles.dot, color]} />
          <View style={[styles.head, color, { borderColor: p.bg }]}><BusIcon size={19} color="#ffffff" /></View>
        </Animated.View>
      </View>
    </Marker>
  );
}

/** The line from a bus to the stop. Stays as it was while it fades out. */
function Way({ from, km, line, under, shown }: Pick<Props, 'line' | 'under'> & { from: Point; km: number | null; shown: boolean }) {
  const way = useMemo(() => (line && km !== null ? wayFrom(line, from, km) : null), [line, from, km]);
  const [last, setLast] = useState(way);
  if (way && way !== last) setLast(way);
  // Not at once, so that it fades in too.
  const [on, setOn] = useState(false);
  const known = shown && way !== null;
  useEffect(() => setOn(known), [known]);
  const data = useMemo(() => linesGeoJSON(last ? [last] : []), [last]);
  return (
    <GeoJSONSource id="bus-way" data={data}>
      <Layer id="bus-way-line" type="line" beforeId={under} style={{ ...BUS_WAY, lineOpacity: on ? 1 : 0, lineOpacityTransition: FADE }} />
    </GeoJSONSource>
  );
}

const FADE = { duration: MOVE_MS, delay: 0 };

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
  stem: { position: 'absolute', left: (WIDTH - STEM) / 2, top: HEAD - 4, width: STEM, height: UP - HEAD + 4 },
  // As big as the rider's.
  dot: {
    position: 'absolute', left: (WIDTH - DOT) / 2, top: UP - DOT / 2, width: DOT, height: DOT, borderRadius: DOT / 2,
    borderWidth: 3, borderColor: '#ffffff',
  },
  // As big as a stop's.
  head: {
    position: 'absolute', left: (WIDTH - HEAD) / 2, top: 0, width: HEAD, height: HEAD, borderRadius: HEAD / 2,
    alignItems: 'center', justifyContent: 'center', borderWidth: 2.7,
  },
});
