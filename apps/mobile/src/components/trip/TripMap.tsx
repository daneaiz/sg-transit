import { Camera, GeoJSONSource, Images, Layer, Map, Marker } from '@maplibre/maplibre-react-native';
import type { CameraRef, ViewStateChangeEvent } from '@maplibre/maplibre-react-native';
import { useEffect, useImperativeHandle, useMemo, useRef, useState, type Ref } from 'react';
import { Animated, Image, StyleSheet, View, type NativeSyntheticEvent } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { MIN_PER_KM, stopOnLine, theme, wayAlong, wayIn, type Point, type TripPlan } from '@transport/shared';
import type { BusComing } from '../../hooks/useCatchBus';
import { useChase } from '../../hooks/useChase';
import { useFacing } from '../../hooks/useFacing';
import { FOLLOW_MS, useFollow } from '../../hooks/useFollow';
import { useGlide } from '../../hooks/useGlide';
import { useMapLoaded } from '../../hooks/useMapLoaded';
import { useMapLook } from '../../hooks/useMapLook';
import { usePalette } from '../../hooks/usePalette';
import { onScreen } from '../../lib/compass';
import { linesGeoJSON, pointsGeoJSON } from '../../lib/mapData';
import { FACING_ICON, SHORTCUT_ICONS } from '../../lib/mapIcons';
import { MOVE_MS, SETTLE } from '../../lib/motion';
import { osmStyle } from '../../lib/osmStyle';
import { fitCamera, guessNote, tripBounds, tripLinesGeoJSON, tripStations, tripStopsGeoJSON, type MapLabel } from '../../lib/rideView';
import { BusMark } from '../BusMark';
import { Stations } from '../quest/Network';
import { Reveal } from '../ui/Appear';
import { Icon, RouteIcon } from '../ui/Icons';
import { MapButton, MapButtons } from '../ui/MapButton';
import { MapCredit } from '../ui/MapCredit';
import { MapVeil } from '../ui/MapVeil';
import { Text } from '../ui/Text';
import { TripStations } from './TripStations';

export type TripMapProps = {
  plan: TripPlan;
  legIndex: number;
  /** For a bus or train, so not under way. */
  waiting: boolean;
  /** Where the rider is now. */
  marker: Point;
  /** The way ahead, degrees from north: follow mode's rotation when the phone does not lead. */
  bearing: number;
  /** What has been ridden so far. */
  passed: Point[][];
  /** The stops lit so far. */
  lit: Point[];
  labels: MapLabel[];
  /** The marker is a guess, and why: it turns grey, and this shows over the foot of the map. */
  note: string | null;
  /** The bus to catch, until it is boarded. */
  bus: BusComing | null;
  /** How far the trip has ridden, in the corner. */
  km: number;
  /** How much of the foot of the map lies under the drawer. */
  foot: number;
};

/** Stations are further apart than bus stops: from further out, the next one shows too. */
const FOLLOW_ZOOM = { bus: 16, walk: 16, mrt: 14 };
/** As if from behind and above the rider. The most MapLibre tilts. */
const FOLLOW_PITCH = 60;
/** How tall a circle on the ground looks from there, for its width. */
const LEANT = Math.cos((FOLLOW_PITCH * Math.PI) / 180);
/** Room around the whole trip, for the name over its end and the halo around the rider. */
const EDGE = { side: 60, top: 48, bottom: 40 };
/** A rider further off than this has not moved but turned up there. A train out of a tunnel may be a station or two from the guess. */
const JUMP_KM = { bus: 1, walk: 1, mrt: 8 };

/**
 * The whole trip drawn on the streets, yellow where it has been ridden. Follow (default) looks ahead from behind the
 * rider, tilted, with the rider in the lower third. On foot it turns with the phone. Overview fits the whole trip and the bus to catch, flat and north up. The button shows the view it leads to. Panning in Follow offers a way back.
 * Loaded only outside Expo Go, which has no MapLibre native code.
 */
export default function TripMap(props: TripMapProps) {
  const map = useMapLook();
  return <Route key={map.mode} {...props} map={map} />;
}

function Route({ plan, legIndex, waiting, marker, bearing, passed, lit, labels, note, bus, km, foot, map }: TripMapProps & { map: ReturnType<typeof useMapLook> }) {
  const p = usePalette();
  const { look, colors } = map;
  const camera = useRef<CameraRef>(null);
  const rider = useRef<RiderRef>(null);
  const turned = (e: NativeSyntheticEvent<ViewStateChangeEvent>) => rider.current?.see({ bearing: e.nativeEvent.bearing, pitch: e.nativeEvent.pitch });
  const [mode, setMode] = useState<'follow' | 'overview'>('follow');
  const [detached, setDetached] = useState(false);
  const { ready, onFinished } = useMapLoaded();
  const [{ width, height }, setSize] = useState({ width: 0, height: 0 });
  const [noteHeight, setNoteHeight] = useState(0);
  const guess = note !== null;
  /** How much of the foot of the map is covered, by the drawer or by the note above it. */
  const covered = guess ? noteHeight : foot;
  const guessed = useFade(guess);
  const still = useReducedMotion();
  /** Raises what stands at the foot of the map clear of the note. */
  const lift = still ? foot - covered : Animated.multiply(guessed, foot - noteHeight);
  const named = useMemo(() => tripStations(plan), [plan]);
  const style = useMemo(() => osmStyle(map.mode, { quiet: true, without: named.map((s) => s.name) }), [map.mode, named]);
  const lines = useMemo(() => tripLinesGeoJSON(plan, colors), [plan, colors]);
  const dots = useMemo(() => tripStopsGeoJSON(plan), [plan]);
  const done = useMemo(() => linesGeoJSON(passed), [passed]);
  const shortcuts = useMemo(() => pointsGeoJSON(plan.legs.flatMap((l) => l.gate ?? [])), [plan]);
  const glow = useMemo(() => pointsGeoJSON(lit), [lit]);
  const leg = plan.legs[legIndex];
  const zoom = FOLLOW_ZOOM[leg.mode];
  const route = useMemo(() => tripBounds(plan), [plan]);
  const way = useWayIn(bus);
  const coming = bus?.at ?? null, busKm = (bus?.minutes ?? 0) / MIN_PER_KM;
  const bounds = useMemo(
    () => (coming ? tripBounds(plan, [coming, ...((way && wayAlong(way, coming, busKm)) ?? [])]) : route),
    [plan, route, way, coming, busKm],
  );
  const lastLeg = plan.legs[plan.legs.length - 1], lastStop = lastLeg.stops.at(-1);
  const end = lastStop && stopOnLine(lastLeg, lastStop);
  const overview = useFade(mode === 'overview');
  // What lies flat on the ground leans back along with the map.
  const flat = useFade(mode === 'overview', FOLLOW_MS);
  const [behind] = useState(() => overview.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }));

  const faced = useFollow({
    camera, on: ready && mode === 'follow' && !detached, at: marker, zoom, pitch: FOLLOW_PITCH, bearing,
    // On board the road ahead is up, however the phone is held.
    byPhone: leg.mode === 'walk' || waiting,
    // Half the height as top padding puts the marker three quarters of the way down: the stops ahead show above.
    top: (height - covered) / 2, bottom: covered,
  });

  useEffect(() => {
    // Stays where the rider has moved it, though the bus goes on.
    if (!ready || mode !== 'overview' || detached) return;
    // Not fitBounds: it may add its padding to what following left behind.
    const { center, zoom: fit } = fitCamera(bounds, width - EDGE.side * 2, height - covered - EDGE.top - EDGE.bottom);
    camera.current?.easeTo({
      center, zoom: fit, pitch: 0, bearing: 0, padding: { top: EDGE.top, right: 0, bottom: EDGE.bottom + covered, left: 0 }, duration: FOLLOW_MS,
    });
  }, [ready, mode, detached, bounds, covered, width, height]);

  const toggle = () => {
    setDetached(false);
    setMode(mode === 'follow' ? 'overview' : 'follow');
  };

  return (
    <View style={styles.fill} onLayout={(e) => setSize(e.nativeEvent.layout)}>
      <Map
        style={styles.fill}
        mapStyle={style}
        attribution={false}
        logo={false}
        onDidFinishLoadingMap={onFinished}
        onRegionWillChange={(e) => {
          if (e.nativeEvent.userInteraction) setDetached(true);
        }}
        onRegionIsChanging={turned} onRegionDidChange={turned}
      >
        <Camera ref={camera} initialViewState={{ bounds: route }} />
        <Stations look={look} plain={!waiting} without={named} />
        <GeoJSONSource id="trip-glow" data={glow}>
          <Layer id="glow" type="circle" style={look.glow} />
        </GeoJSONSource>
        <GeoJSONSource id="trip-lines" data={lines}>
          <Layer
            id="trip-ride"
            type="line"
            filter={['!=', ['get', 'kind'], 'walk']}
            style={{ lineColor: ['get', 'color'], lineWidth: 6, lineCap: 'round', lineJoin: 'round' }}
          />
          <Layer
            id="trip-walk"
            type="line"
            filter={['==', ['get', 'kind'], 'walk']}
            style={{ lineColor: ['get', 'color'], lineWidth: 3, lineDasharray: [1, 2], lineCap: 'round' }}
          />
        </GeoJSONSource>
        <GeoJSONSource id="trip-passed" data={done}>
          <Layer id="passed-edge" type="line" style={look.litEdge} />
          <Layer id="passed-line" type="line" style={look.lit} />
        </GeoJSONSource>
        <GeoJSONSource id="trip-stops" data={dots}>
          <Layer
            id="trip-stop-dots"
            type="circle"
            style={look.tripStop}
          />
        </GeoJSONSource>
        {/* A layer, not a marker, so that the name of a stop beside it stays on top. */}
        <Images images={SHORTCUT_ICONS[map.mode]} />
        <GeoJSONSource id="trip-shortcuts" data={shortcuts}>
          <Layer
            id="trip-shortcut" type="symbol"
            style={{ iconImage: `shortcut-${map.mode}`, iconAllowOverlap: true, iconIgnorePlacement: true }}
          />
        </GeoJSONSource>
        <TripStations
          stations={named} onFoot={leg.mode === 'walk' || waiting} far={mode === 'overview'} mode={map.mode} colors={colors} look={look}
        />
        <Coming bus={bus} />
        {labels.map((l) => (
          <Marker key={l.key} id={`label-${l.key}`} lngLat={[l.at.lng, l.at.lat]} anchor="bottom" offset={[0, -8]}>
            {/* From far out only the trip's end is named: the others would pile up. */}
            <Animated.View style={[styles.label, { backgroundColor: p.button, opacity: l.inOverview ? overview : l.at.lat === end?.lat && l.at.lng === end.lng ? 1 : behind }]}>
              <Text style={[styles.labelText, { color: p.onButton }]} numberOfLines={1}>
                {l.name}
              </Text>
            </Animated.View>
          </Marker>
        ))}
        <Rider ref={rider} at={marker} jumpKm={JUMP_KM[leg.mode]} guess={guess} guessed={guessed} flat={flat} onFacing={faced} />
      </Map>

      <MapVeil ready={ready} colors={colors} />
      <Animated.View style={[styles.controls, { bottom: foot + 12, transform: [{ translateY: lift }] }]}>
        <MapButtons palette={p}>
          {mode === 'follow' && detached ? (
            <MapButton label="Back to me" onPress={() => setDetached(false)}>
              <Icon name="crosshair" color={p.ink} />
            </MapButton>
          ) : null}
          <MapButton label={mode === 'follow' ? 'Show the whole trip' : 'Look ahead from behind me'} under={mode === 'follow' && detached} onPress={toggle}>
            <View style={styles.icons}>
              <Animated.View style={{ opacity: behind }}><RouteIcon color={p.ink} /></Animated.View>
              <Animated.View style={[styles.over, { opacity: overview }]}><Icon name="navigation-2" color={p.ink} /></Animated.View>
            </View>
          </MapButton>
        </MapButtons>
      </Animated.View>
      <Reveal from={-6} style={styles.ridden} pointerEvents="none">{km >= 0.05 ? (
        <View
          accessible
          accessibilityLabel={`${km.toFixed(1)} km travelled`}
          style={[styles.pill, { backgroundColor: p.bg, boxShadow: `0 1px 0 ${p.edge}` }]}
        >
          <Text style={[styles.km, { color: p.ink }]}>{km.toFixed(1)} km</Text>
        </View>
      ) : null}</Reveal>
      <Foot foot={foot} note={note} guessed={guessed} lift={lift} onHeight={setNoteHeight} />
    </View>
  );
}

/** The bus's way from the start of its route to where the rider boards, or null when that is not known. */
function useWayIn(bus: BusComing | null) {
  const [service, stop, to] = [bus?.service, bus?.stop, bus?.to];
  return useMemo(() => (service === undefined || stop === undefined ? null : wayIn(service, stop, to)), [service, stop, to]);
}

/** The bus to catch and its way to the stop, over the trip's lines and under its stops. Fades out where it is once there is none. */
function Coming({ bus }: { bus: BusComing | null }) {
  const [last, setLast] = useState(bus);
  if (bus && bus !== last) setLast(bus);
  const gone = bus === null;
  useEffect(() => {
    if (!gone) return;
    const id = setTimeout(() => setLast(null), MOVE_MS);
    return () => clearTimeout(id);
  }, [gone]);
  const line = useWayIn(last);
  return last ? (
    <BusMark
      turn={last.turn} service={last.service} at={gone ? null : last.at} eta={last.eta} line={line} guessKm={last.minutes / MIN_PER_KM}
      under="trip-stop-dots"
    />
  ) : null;
}

/** 1 when on, 0 when not, fading between the two. */
function useFade(on: boolean, duration = MOVE_MS): Animated.Value {
  const [at] = useState(() => new Animated.Value(on ? 1 : 0));
  useEffect(() => {
    const run = Animated.timing(at, { toValue: on ? 1 : 0, duration, easing: SETTLE, useNativeDriver: true });
    run.start();
    return () => run.stop();
  }, [at, on, duration]);
  return at;
}

/** Whose map it is, and the note about guessing, which lifts that as it comes. The note is always there, so its height is known. */
function Foot({ foot, note, guessed, lift, onHeight }: {
  foot: number; note: string | null; guessed: Animated.Value; lift: number | Animated.AnimatedInterpolation<number>; onHeight(height: number): void;
}) {
  const p = usePalette();
  // Its words stay while it fades out.
  const [words, setWords] = useState(note ?? guessNote('granted'));
  if (note !== null && note !== words) setWords(note);
  return (
    <>
      <Animated.View
        pointerEvents="none"
        accessibilityElementsHidden={note === null}
        importantForAccessibility={note === null ? 'no-hide-descendants' : 'auto'}
        onLayout={(e) => onHeight(e.nativeEvent.layout.height)}
        style={[styles.note, { paddingBottom: 11 + foot, backgroundColor: p.panel, opacity: guessed }]}
      >
        <Text style={[styles.noteText, { color: p.mute }]}>{words}</Text>
      </Animated.View>
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { transform: [{ translateY: lift }] }]}>
        <MapCredit bottom={foot + 8} />
      </Animated.View>
    </>
  );
}

/** How the map is turned and leans now. */
type Lie = { bearing: number; pitch: number };
type RiderRef = { see(now: Lie): void };

/**
 * Drawn by itself, so that only the dot is drawn again as it glides and turns. An arrow shows the way the phone is facing,
 * and it is told through its ref how the map lies, to point along it. Grey in a wide ring, with no arrow, when its place is a guess.
 */
function Rider({ at, jumpKm, guess, guessed, flat, onFacing, ref }: {
  at: Point; jumpKm: number; guess: boolean; guessed: Animated.Value; flat: Animated.Value;
  /** Gets the way the phone is facing as it turns, or null when that is not known. */
  onFacing(facing: number | null): void; ref: Ref<RiderRef>;
}) {
  const [lie, setLie] = useState<Lie>({ bearing: 0, pitch: 0 });
  useImperativeHandle(ref, () => ({
    see: (now) => setLie((was) => (was.bearing === now.bearing && was.pitch === now.pitch ? was : now)),
  }), []);
  const { facing, known: faces, sure } = useFacing(!guess);
  // The map turns along even when the compass is unsure. The arrow is only for when it is not.
  useEffect(() => onFacing(faces ? facing : null), [onFacing, faces, facing]);
  const turn = onScreen(useChase(facing, 0.5, !faces), lie.bearing, lie.pitch);
  const arrow = useFade(sure);
  const { lat, lng } = useGlide(at, FOLLOW_MS, jumpKm);
  const [known] = useState(() => guessed.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }));
  const [scaleY] = useState(() => flat.interpolate({ inputRange: [0, 1], outputRange: [LEANT, 1] }));
  return (
    <Marker id="rider" lngLat={[lng, lat]} anchor="center">
      <View style={styles.around} accessibilityLabel="You are here">
        <Animated.View style={[styles.ring, { opacity: guessed, transform: [{ scaleY }] }]} />
        <Animated.View style={[styles.halo, { opacity: known, transform: [{ scaleY }] }]} />
        <Animated.View style={[styles.facing, { opacity: arrow, transform: [{ rotate: `${turn}deg` }] }]}>
          <Image source={FACING_ICON.facing} style={styles.arrow} />
        </Animated.View>
        <View style={styles.rider} />
        <Animated.View style={[styles.rider, styles.guess, { opacity: guessed }]} />
      </View>
    </Marker>
  );
}

const RING = 88;
const HALO = 48;
const DOT = 20;
/** The arrow's picture, with the dot in its middle. */
const ARROW = 48;

const styles = StyleSheet.create({
  fill: { flex: 1 },
  controls: { position: 'absolute', right: 16 },
  ridden: { position: 'absolute', top: 12, right: 16 },
  pill: { height: 24, justifyContent: 'center', paddingHorizontal: 9, borderRadius: 12 },
  km: { fontSize: 13, lineHeight: 17, fontWeight: '700', fontVariant: ['tabular-nums'] },
  icons: { width: 22, height: 22 },
  over: { position: 'absolute', left: 0, top: 0 },
  label: { maxWidth: 160, paddingHorizontal: 7, paddingVertical: 2, borderRadius: 4 },
  labelText: { fontSize: 13, fontWeight: '600' },
  note: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 20, paddingTop: 11 },
  noteText: { fontSize: 14, lineHeight: 19 },
  around: { width: RING, height: RING },
  ring: {
    position: 'absolute', left: 0, top: 0, width: RING, height: RING, borderRadius: RING / 2,
    borderWidth: 1.5, borderStyle: 'dashed', borderColor: theme.light.mute, backgroundColor: `${theme.light.mute}30`,
  },
  halo: {
    position: 'absolute', left: (RING - HALO) / 2, top: (RING - HALO) / 2, width: HALO, height: HALO, borderRadius: HALO / 2,
    backgroundColor: '#e1453540',
  },
  facing: { position: 'absolute', left: (RING - ARROW) / 2, top: (RING - ARROW) / 2, width: ARROW, height: ARROW },
  arrow: { width: ARROW, height: ARROW },
  rider: {
    position: 'absolute', left: (RING - DOT) / 2, top: (RING - DOT) / 2, width: DOT, height: DOT, borderRadius: DOT / 2,
    backgroundColor: theme.alert, borderWidth: 3, borderColor: '#ffffff',
  },
  guess: { backgroundColor: theme.light.mute },
});
