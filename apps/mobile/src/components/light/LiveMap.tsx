import { Camera, GeoJSONSource, Images, Layer, Map } from '@maplibre/maplibre-react-native';
import type { CameraRef, ViewStateChangeEvent } from '@maplibre/maplibre-react-native';
import { useEffect, useImperativeHandle, useMemo, useRef, useState, type ComponentProps, type Ref } from 'react';
import { StyleSheet, View, type NativeSyntheticEvent } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { distanceKm, findStop, stations, stops, type Point } from '@transport/shared';
import { useMapLoaded } from '../../hooks/useMapLoaded';
import { useMapLook } from '../../hooks/useMapLook';
import { usePinDrop } from '../../hooks/usePinDrop';
import { locateTarget, pointsGeoJSON } from '../../lib/mapData';
import { MAP_ICONS } from '../../lib/mapIcons';
import { exploreLook, FAR_STOPS_UNTIL, NUMBERS_FROM, STOPS_FROM } from '../../lib/mapLayers';
import { SPOT_MS } from '../../lib/motion';
import { closestStop, middleStop } from '../../lib/nearMiddle';
import { osmStyle } from '../../lib/osmStyle';
import { closestTo, exitDots, findStation, stationDots, stationNumbers, stopDots } from '../../lib/stationMap';
import { MeMark } from '../MeMark';
import { Streets } from '../quest/Network';
import { MapCredit } from '../ui/MapCredit';
import { MapVeil } from '../ui/MapVeil';
import { NorthButton, type NorthRef } from '../ui/NorthButton';

type Change = NativeSyntheticEvent<ViewStateChangeEvent>;
type SourcePress = NonNullable<ComponentProps<typeof GeoJSONSource>['onPress']>;

export type LiveMapRef = { /** Glides to a spot, close in, and picks the stop closest to it. */ goTo(at: Point): void };
export type LiveMapProps = {
  ref?: Ref<LiveMapRef>;
  /** The stop picked: the one closest to the middle of the map, as it moves. */
  code: string | null;
  /** Gets null when no stop is on the map. */
  onPick(code: string | null): void;
  /** Where the rider is, if that is in Singapore. */
  me: Point | null;
  /** Where to open while that is not known: where the phone last was. */
  start: Point | null;
  /** How much of the map's foot is covered, and where the button to turn it north goes, both in points. */
  foot: number;
  northTop: number;
};

const NONE = new Set<string>();
const ALL_STOPS = stopDots(stops, NONE);
const ALL_STATIONS = stationDots(NONE);
const ALL_NUMBERS = stationNumbers(stations);
const ALL_EXITS = exitDots(stations.map((s) => s.name));
const FINGER = { top: 12, right: 12, bottom: 12, left: 12 };
const EXACT = { top: 2, right: 2, bottom: 2, left: 2 };
/** The map keeps up with the rider in moves of at least this much, until they take it in hand. */
const MOVED_KM = 0.05;

/**
 * The map that is the light app's first screen. A pin stands on the stop closest to its middle, and moves from stop to stop as
 * the map is dragged. A tap on a stop or station glides there. Opens on the rider, once they are found.
 */
export default function LiveMap(props: LiveMapProps) {
  const map = useMapLook();
  return <Board key={map.mode} {...props} map={map} />;
}

function Board({ ref, code, onPick, me, start, foot, northTop, map }: LiveMapProps & { map: ReturnType<typeof useMapLook> }) {
  const { mode, colors, look } = map;
  const still = useReducedMotion();
  const camera = useRef<CameraRef>(null);
  const north = useRef<NorthRef>(null);
  const size = useRef({ width: 0, height: 0 });
  const { ready, finished, onFinished } = useMapLoaded();
  const style = useMemo(() => osmStyle(mode, { stationNamesUntil: NUMBERS_FROM, buildings: true }), [mode]);
  const more = useMemo(() => exploreLook(mode, colors, false), [mode, colors]);
  const picked = useMemo(() => pointsGeoJSON(stops.filter((s) => s.code === code)), [code]);

  // What is picked can be a stop that the map opens on again, as when light turns to dark.
  const [first] = useState(() => findStop(stops, code ?? '') ?? me ?? start);
  const [view] = useState(() => locateTarget(first));
  // In the rider's hand, from their first touch until the map next moves by itself. The end of one move of it says nothing
  // about whether another follows.
  const inHand = useRef(false);
  const [dragging, setDragging] = useState(false);
  // Moved, or a stop tapped: from then on it stays where it is put.
  const touched = useRef(code !== null);
  const shown = useRef(code);
  // Where the map last went for the rider.
  const middle = useRef<Point | null>(me && first === me ? me : null);
  const drop = usePinDrop(code, ready, 0, dragging);

  const pick = (next: string | null) => {
    if (next === shown.current) return;
    shown.current = next;
    onPick(next);
  };
  const glide = (at: Point, stop: string | null, zoom?: number) => {
    inHand.current = false;
    setDragging(false);
    pick(stop);
    camera.current?.easeTo({ center: [at.lng, at.lat], ...(zoom !== undefined && { zoom }), duration: still ? 0 : SPOT_MS });
  };

  const goTo = (at: Point) => {
    touched.current = false;
    middle.current = at;
    glide(at, closestStop(at)?.code ?? null, locateTarget(at).zoom);
  };
  useImperativeHandle(ref, () => ({ goTo }));

  useEffect(() => {
    if (!me || touched.current) return;
    if (ready && (!middle.current || distanceKm(middle.current, me) > MOVED_KM)) return goTo(me);
    // They are found more closely without the map having to move.
    pick(closestStop(me)?.code ?? null);
  }, [ready, me]); // eslint-disable-line react-hooks/exhaustive-deps

  const follow = (e: Change) => {
    const { center: [lng, lat], zoom, bearing, userInteraction } = e.nativeEvent;
    if (userInteraction && !inHand.current) {
      inHand.current = true;
      touched.current = true;
      setDragging(true);
    }
    if (!inHand.current) return;
    const { width, height } = size.current;
    pick(middleStop({ center: { lat, lng }, zoom, bearing }, { width, height: height - 2 * foot })?.code ?? null);
  };

  const pressed = (key: 'station' | 'code'): SourcePress => (e) => {
    const { features, lngLat } = e.nativeEvent;
    const value = closestTo(features, lngLat as [number, number])?.properties?.[key];
    if (value === undefined || value === null) return;
    const at = key === 'station' ? findStation(String(value)) : findStop(stops, String(value));
    if (!at) return;
    touched.current = true;
    glide(at, key === 'station' ? closestStop(at)?.code ?? null : String(value));
  };

  return (
    <View style={[styles.fill, { backgroundColor: colors.ground }]}>
      {/* Reaches as far above the screen as its foot is covered, so that its middle is the middle of what can be seen. */}
      <View style={[styles.map, { top: -foot }]} onLayout={(e) => { size.current = e.nativeEvent.layout; }}>
        <Map
          style={styles.fill}
          mapStyle={style}
          attribution={false}
          logo={false}
          onDidFinishLoadingMap={onFinished}
          onRegionWillChange={follow}
          onRegionIsChanging={(e) => {
            north.current?.see(e);
            follow(e);
          }}
          onRegionDidChange={(e) => {
            north.current?.see(e);
            follow(e);
          }}
        >
          <Camera ref={camera} initialViewState={view} />
          <Images images={MAP_ICONS[mode]} />
          <Streets look={look} alone={ready && !finished} stopsUntil={FAR_STOPS_UNTIL} />
          <GeoJSONSource id="exits" data={ALL_EXITS} hitbox={EXACT} onPress={pressed('station')}>
            <Layer id="exit" type="symbol" minzoom={more.exitsFrom} style={more.exit} />
          </GeoJSONSource>
          <GeoJSONSource id="stops" data={ALL_STOPS} hitbox={FINGER} onPress={pressed('code')}>
            <Layer id="stop-dot" type="circle" minzoom={STOPS_FROM} style={more.stop} />
          </GeoJSONSource>
          <GeoJSONSource id="station-dots" data={ALL_STATIONS} hitbox={FINGER} onPress={pressed('station')}>
            <Layer id="station-ring" type="circle" style={look.stationRing} />
            <Layer id="station-dot" type="circle" style={more.station} />
          </GeoJSONSource>
          <MeMark at={me} look={look} />
          <GeoJSONSource id="station-numbers" data={ALL_NUMBERS} hitbox={EXACT} onPress={pressed('station')}>
            <Layer id="station-number" type="symbol" minzoom={NUMBERS_FROM} style={more.number} />
          </GeoJSONSource>
          <GeoJSONSource id="station-titles" data={ALL_STATIONS}>
            <Layer id="station-title" type="symbol" minzoom={NUMBERS_FROM} style={more.name} />
          </GeoJSONSource>
          <GeoJSONSource id="picked-stop" data={picked}>
            <Layer id="pin" type="symbol" style={{ ...more.pin, ...drop }} />
          </GeoJSONSource>
        </Map>
        <MapVeil ready={ready} colors={colors} />
      </View>
      <NorthButton ref={north} camera={camera} style={[styles.north, { top: northTop }]} />
      <MapCredit bottom={foot + CLEAR} />
    </View>
  );
}

/** Between what covers the foot of the map and what stands on it. */
const CLEAR = 12;

const styles = StyleSheet.create({
  fill: { flex: 1 },
  map: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  north: { position: 'absolute', right: 16 },
});
