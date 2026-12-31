import { Camera, GeoJSONSource, Images, Layer, Map } from '@maplibre/maplibre-react-native';
import type { CameraRef, ViewStateChangeEvent } from '@maplibre/maplibre-react-native';
import { useEffect, useImperativeHandle, useMemo, useRef, useState, type ComponentProps, type Ref } from 'react';
import { StyleSheet, View, type NativeSyntheticEvent } from 'react-native';
import { distanceKm, findStop, stations, stops, type Point } from '@transport/shared';
import { useAim } from '../../hooks/useAim';
import { useMapLoaded } from '../../hooks/useMapLoaded';
import { useMapLook } from '../../hooks/useMapLook';
import { locateTarget } from '../../lib/mapData';
import { MAP_ICONS } from '../../lib/mapIcons';
import { exploreLook, FAR_STOPS_UNTIL, NUMBERS_FROM, STOPS_FROM } from '../../lib/mapLayers';
import { SPOT_MS } from '../../lib/motion';
import { closestStop, middleStop } from '../../lib/nearMiddle';
import { osmStyle } from '../../lib/osmStyle';
import { closestTo, exitDots, findStation, stationDots, stationNumbers, stopDots, type Picked } from '../../lib/stationMap';
import { AimPin } from '../AimPin';
import { MeMark } from '../MeMark';
import { Streets } from '../quest/Network';
import { MapCredit } from '../ui/MapCredit';
import { MapVeil } from '../ui/MapVeil';
import { NorthButton, type NorthRef } from '../ui/NorthButton';

type Change = NativeSyntheticEvent<ViewStateChangeEvent>;
type SourcePress = NonNullable<ComponentProps<typeof GeoJSONSource>['onPress']>;

export type LiveMapRef = { /** Glides to the stop closest to a spot, close in, and picks it. */ goTo(at: Point): void };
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
/** Another stop has to be this much closer before the map leaves the one it is on, as the rider's place wavers. */
const CLOSER_KM = 0.02;

/**
 * The map that is the light app's first screen. A pin stays in its middle: it lifts as the map is dragged, and the map then
 * glides so that it drops on the closest stop. A tap on a stop or station goes there. Opens on the rider's closest stop, once
 * they are found.
 */
export default function LiveMap(props: LiveMapProps) {
  const map = useMapLook();
  return <Board key={map.mode} {...props} map={map} />;
}

function Board({ ref, code, onPick, me, start, foot, northTop, map }: LiveMapProps & { map: ReturnType<typeof useMapLook> }) {
  const { mode, colors, look } = map;
  const camera = useRef<CameraRef>(null);
  const north = useRef<NorthRef>(null);
  const size = useRef({ width: 0, height: 0 });
  const { ready, finished, onFinished } = useMapLoaded();
  const style = useMemo(() => osmStyle(mode, { stationNamesUntil: NUMBERS_FROM, buildings: true }), [mode]);
  const more = useMemo(() => exploreLook(mode, colors, false), [mode, colors]);

  // What is picked can be a stop that the map opens on again, as when light turns to dark.
  const [first] = useState(() => findStop(stops, code ?? '') ?? (me && closestStop(me)));
  const [opensOn] = useState<Picked>(() => (first ? { stop: first.code } : null));
  const [view] = useState(() => locateTarget(first ?? start));
  // Moved, or a stop tapped: from then on it stays where it is put.
  const touched = useRef(code !== null);
  const shown = useRef(code);
  // The stop the map last went to for the rider.
  const landed = useRef(first);
  // In the rider's hand, from their first touch until the pin drops.
  const inHand = useRef(false);

  const pick = (next: string | null) => {
    if (next === shown.current) return;
    shown.current = next;
    onPick(next);
  };
  const closest = ({ center: [lng, lat], zoom, bearing }: ViewStateChangeEvent): Picked => {
    const { width, height } = size.current;
    const stop = middleStop({ center: { lat, lng }, zoom, bearing }, { width, height: height - 2 * foot });
    return stop && { stop: stop.code };
  };
  const { pin, land, moving, rested } = useAim({
    aim: {
      first: opensOn,
      onLift: () => {
        inHand.current = true;
        touched.current = true;
      },
      closest,
    },
    ready,
    camera,
    onPick: (picked) => {
      inHand.current = false;
      pick(picked && 'stop' in picked ? picked.stop : null);
    },
  });

  /** Goes to the stop closest to the rider, close in. */
  const goTo = (at: Point) => {
    const stop = closestStop(at);
    if (!stop) return;
    touched.current = false;
    // The map goes there once it has loaded.
    if (!ready) return pick(stop.code);
    landed.current = stop;
    land({ stop: stop.code }, SPOT_MS, locateTarget(stop).zoom);
  };
  useImperativeHandle(ref, () => ({ goTo }));

  useEffect(() => {
    if (!me || touched.current) return;
    const stop = closestStop(me), on = landed.current;
    if (on && stop && distanceKm(me, on) - distanceKm(me, stop) < CLOSER_KM) return pick(on.code);
    if (ready) return goTo(me);
    pick(stop?.code ?? null);
  }, [ready, me]); // eslint-disable-line react-hooks/exhaustive-deps

  /** While the map is dragged, the card already shows the stop the pin would drop on. */
  const follow = (e: Change) => {
    moving(e);
    if (!inHand.current) return;
    const under = closest(e.nativeEvent);
    pick(under && 'stop' in under ? under.stop : null);
  };

  const pressed = (key: 'station' | 'code'): SourcePress => (e) => {
    const { features, lngLat } = e.nativeEvent;
    const value = closestTo(features, lngLat as [number, number])?.properties?.[key];
    if (value === undefined || value === null) return;
    const at = key === 'station' ? findStation(String(value)) : findStop(stops, String(value));
    const stop = at && closestStop(at);
    if (!stop) return;
    touched.current = true;
    land({ stop: key === 'code' ? String(value) : stop.code }, SPOT_MS);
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
            rested(e);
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
        </Map>
        <AimPin state={pin} mode={mode} />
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
