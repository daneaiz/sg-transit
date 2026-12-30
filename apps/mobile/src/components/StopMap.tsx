import { Camera, GeoJSONSource, Images, Layer, Map } from '@maplibre/maplibre-react-native';
import type { CameraRef, MapRef } from '@maplibre/maplibre-react-native';
import { useEffect, useMemo, useRef, useState, type ComponentProps } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { findStop, inSingapore, stations, stops, type Point } from '@transport/shared';
import { locateTarget, pointsGeoJSON, stopsGeoJSON } from '../lib/mapData';
import { useAim, type Aim } from '../hooks/useAim';
import { useMapLoaded } from '../hooks/useMapLoaded';
import { useMapLook } from '../hooks/useMapLook';
import { usePalette } from '../hooks/usePalette';
import { usePinDrop } from '../hooks/usePinDrop';
import { useQuest } from '../hooks/useQuest';
import { MAP_ICONS } from '../lib/mapIcons';
import { exploreLook, fading, FAR_STOPS_UNTIL, NUMBERS_FROM, STOPS_FROM } from '../lib/mapLayers';
import { litStations, litStops } from '../lib/questHome';
import { SCREEN_MS, SPOT_MS } from '../lib/motion';
import { openSettings } from '../lib/openSettings';
import { osmStyle } from '../lib/osmStyle';
import {
  closestTo, exitDots, findStation, pickedPoint, stationBounds, stationDots, stationNumbers, stopDots, type Picked,
} from '../lib/stationMap';
import type { LocationState } from '../lib/tripLocation';
import { AimPin } from './AimPin';
import { Streets } from './quest/Network';
import { Icon } from './ui/Icons';
import { MapButton, MapButtons } from './ui/MapButton';
import { MeMark } from './MeMark';
import { MapCredit } from './ui/MapCredit';
import { MapVeil } from './ui/MapVeil';
import { NorthButton, type NorthRef } from './ui/NorthButton';

export type { Picked };

type Props = {
  picked: Picked;
  /** Gets what was tapped, or null for the bare map. */
  onPick(picked: Picked): void;
  me: Point | null;
  location: LocationState;
  /** Looks for the phone, asking for permission if need be. */
  onLocate(): Promise<Point | null>;
  /** How much of the map's foot is covered, in points. */
  foot: number;
  /** The same with a stop picked, where that covers more. */
  stopFoot?: number;
  /** What lies over the top of the map, in points. */
  over?: number;
  /** Picks by moving the map under a pin in its middle, as well as by a tap. */
  aim?: Aim;
};

type Filter = ['!=' | '==', ['get', string], string];
type SourcePress = NonNullable<ComponentProps<typeof GeoJSONSource>['onPress']>;

const ALL_NUMBERS = stationNumbers(stations);
const ALL_EXITS = exitDots(stations.map((s) => s.name));
const FINGER = { top: 12, right: 12, bottom: 12, left: 12 };
/** The room a stop keeps to what is below it. */
const CLEAR = 28;
const EXACT = { top: 2, right: 2, bottom: 2, left: 2 };

/** Every stop, station and exit to tap, on the same map as the home screen's. Opens close in on the rider if they are known. */
export default function StopMap(props: Props) {
  const map = useMapLook();
  return <Board key={map.mode} {...props} map={map} />;
}

function Board({ picked, onPick, me, location, onLocate, foot, stopFoot = foot, over = 0, aim, map }: Props & { map: ReturnType<typeof useMapLook> }) {
  const p = usePalette();
  const { mode, colors, look } = map;
  const { collection } = useQuest();
  const camera = useRef<CameraRef>(null);
  const board = useRef<MapRef>(null);
  const size = useRef({ width: 0, height: 0 });
  const north = useRef<NorthRef>(null);
  const { ready, finished, onFinished } = useMapLoaded();
  const [locating, setLocating] = useState(false);
  const lastPress = useRef(0);

  const stationName = picked && 'station' in picked ? picked.station : null;
  const stopCode = picked && 'stop' in picked ? picked.stop : null;
  // The pin in the middle does for both.
  const droppedOn = aim ? null : stopCode;
  // That pin stands on the station's name and numbers, which the panel says as well. The last station it stood on is drawn
  // by layers of its own, so that its name can fade.
  const under = aim ? stationName : null;
  const [lastUnder, setLastUnder] = useState(under);
  if (under !== null && under !== lastUnder) setLastUnder(under);
  const others: Filter = ['!=', ['get', 'station'], lastUnder ?? ''];
  const only: Filter = ['==', ['get', 'station'], lastUnder ?? ''];
  const style = useMemo(() => osmStyle(mode, { stationNamesUntil: NUMBERS_FROM, buildings: true }), [mode]);
  const more = useMemo(() => exploreLook(mode, colors, stationName !== null), [mode, colors, stationName]);

  const lit = useMemo(() => litStops(collection), [collection]);
  const trains = useMemo(() => litStations(collection), [collection]);
  const stopData = useMemo(() => stopDots(stops, lit), [lit]);
  const litStopData = useMemo(() => stopsGeoJSON(stops.filter((s) => lit.has(s.code))), [lit]);
  const stationData = useMemo(() => stationDots(new Set(trains.map((s) => s.name))), [trains]);
  const litStationData = useMemo(() => pointsGeoJSON(trains), [trains]);
  const pickedStation = useMemo(() => pointsGeoJSON(stations.filter((s) => s.name === stationName)), [stationName]);
  const pickedStop = useMemo(() => pointsGeoJSON(stops.filter((s) => s.code === droppedOn)), [droppedOn]);
  const drop = usePinDrop(droppedOn, ready);
  const { pin, land, landNear, moving, rested } = useAim({ aim, ready, camera, onPick });
  const pickedExits = useMemo(() => exitDots(stationName !== null ? [stationName] : [], 'picked'), [stationName]);

  // Goes to the rider once, when they are first found, unless they have started looking around.
  const [start] = useState(() => locateTarget(pickedPoint(aim?.first ?? null) ?? me));
  const settled = useRef(!!aim?.first || (!!me && inSingapore(me)));
  useEffect(() => {
    if (aim?.to) settled.current = true;
    if (!ready || settled.current || !me || !inSingapore(me)) return;
    settled.current = true;
    camera.current?.flyTo({ ...locateTarget(me), duration: 1000 });
  }, [ready, me, aim?.to]);

  const off = location === 'ask' || location === 'denied';
  async function near() {
    if (locating) return;
    if (!me && location === 'denied') return openSettings();
    setLocating(true);
    const at = await onLocate();
    setLocating(false);
    settled.current = true;
    const spot = at ?? me;
    const view = locateTarget(spot);
    if (aim && spot && inSingapore(spot) && landNear(spot, SPOT_MS, view.zoom)) return;
    camera.current?.flyTo({ ...view, duration: 1500 });
  }

  const pickStation = (name: string) => {
    const station = findStation(name);
    if (!station) return;
    settled.current = true;
    onPick({ station: name });
    // Room for the station's name above, the button on the right, and the panel below.
    camera.current?.fitBounds(stationBounds(station, me), {
      padding: { top: 64, right: 72, bottom: foot + 40, left: 40 }, duration: 700,
    });
  };
  /** Moves the map up when what comes up for a stop would cover it. */
  const clear = async (code: string) => {
    const stop = findStop(stops, code);
    if (!stop || !board.current) return;
    const { width, height } = size.current;
    const [, y] = await board.current.project([stop.lng, stop.lat]);
    const covered = y - (height - stopFoot - CLEAR);
    if (covered <= 0) return;
    const center = await board.current.unproject([width / 2, height / 2 + covered]);
    camera.current?.easeTo({ center, duration: SCREEN_MS });
  };
  const pressed = (key: 'station' | 'code'): SourcePress => (e) => {
    const { features, lngLat } = e.nativeEvent;
    const value = closestTo(features, lngLat as [number, number])?.properties?.[key];
    if (value === undefined || value === null) return;
    lastPress.current = Date.now();
    if (aim) {
      settled.current = true;
      return land(key === 'station' ? { station: String(value) } : { stop: String(value) });
    }
    if (key === 'station') return pickStation(String(value));
    settled.current = true;
    onPick({ stop: String(value) });
    // Without it the stop is only covered, and the map can still be dragged.
    if (stopFoot > foot) clear(String(value)).catch(() => {});
  };

  return (
    <View style={[styles.fill, { backgroundColor: colors.ground }]} onLayout={(e) => { size.current = e.nativeEvent.layout; }}>
      <Map
        ref={board}
        style={styles.fill}
        mapStyle={style}
        attribution={false}
        logo={false}
        onDidFinishLoadingMap={onFinished}
        onRegionWillChange={(e) => {
          if (e.nativeEvent.userInteraction) settled.current = true;
          moving(e);
        }}
        onRegionIsChanging={(e) => {
          north.current?.see(e);
          moving(e);
        }}
        onRegionDidChange={(e) => {
          north.current?.see(e);
          rested(e);
        }}
        onPress={() => {
          // A tap on a stop can also reach the map; don't let it clear what was just picked.
          // A pin in the middle stays where it is.
          if (!aim && Date.now() - lastPress.current > 300) onPick(null);
        }}
      >
        <Camera ref={camera} initialViewState={start} />
        <Images images={MAP_ICONS[mode]} />
        <Streets look={look} alone={ready && !finished} stopsUntil={FAR_STOPS_UNTIL} />
        <GeoJSONSource id="station-light" data={litStationData}>
          <Layer id="station-glow" type="circle" style={{ ...look.bigGlow, ...more.glow }} />
        </GeoJSONSource>
        <GeoJSONSource id="lit-stops" data={litStopData}>
          <Layer id="stop-glow" type="circle" style={{ ...look.glow, ...more.glow }} />
          <Layer id="lit-stop" type="circle" maxzoom={FAR_STOPS_UNTIL} style={{ ...look.litDot, ...more.dimmed }} />
        </GeoJSONSource>
        <GeoJSONSource id="exits" data={ALL_EXITS} hitbox={EXACT} onPress={pressed('station')}>
          <Layer id="exit" type="symbol" minzoom={more.exitsFrom} filter={['!=', ['get', 'station'], stationName ?? '']} style={more.exit} />
        </GeoJSONSource>
        <GeoJSONSource id="stops" data={stopData} hitbox={FINGER} onPress={pressed('code')}>
          <Layer id="stop-dot" type="circle" minzoom={STOPS_FROM} style={more.stop} />
        </GeoJSONSource>
        <GeoJSONSource id="station-dots" data={stationData} hitbox={FINGER} onPress={pressed('station')}>
          <Layer id="station-ring" type="circle" style={look.stationRing} />
          <Layer id="station-dot" type="circle" style={more.station} />
        </GeoJSONSource>
        <GeoJSONSource id="picked-station" data={pickedStation}>
          <Layer id="picked-ring" type="circle" style={more.pickedRing} />
          <Layer id="picked-station" type="circle" style={more.pickedStation} />
        </GeoJSONSource>
        <MeMark at={me} look={look} />
        <GeoJSONSource id="station-numbers" data={ALL_NUMBERS} hitbox={EXACT} onPress={pressed('station')}>
          <Layer id="station-number" type="symbol" minzoom={NUMBERS_FROM} filter={others} style={more.number} />
          <Layer id="under-number" type="symbol" minzoom={NUMBERS_FROM} filter={only} style={{ ...more.number, ...fading(under !== null) }} />
        </GeoJSONSource>
        <GeoJSONSource id="station-titles" data={stationData}>
          <Layer id="station-title" type="symbol" minzoom={NUMBERS_FROM} filter={others} style={more.name} />
          <Layer id="under-title" type="symbol" minzoom={NUMBERS_FROM} filter={only} style={{ ...more.name, ...fading(under !== null) }} />
        </GeoJSONSource>
        <GeoJSONSource id="picked-exits" data={pickedExits}>
          <Layer id="picked-exit" type="symbol" minzoom={NUMBERS_FROM} style={more.pickedExit} />
        </GeoJSONSource>
        <GeoJSONSource id="picked-stop" data={pickedStop}>
          <Layer id="pin" type="symbol" style={{ ...more.pin, ...drop }} />
        </GeoJSONSource>
      </Map>
      {aim ? <AimPin state={pin} mode={mode} /> : null}

      <MapVeil ready={ready} colors={colors} />
      <View pointerEvents="box-none" style={[styles.controls, { top: over + 16 }]}>
        <MapButtons palette={p}>
          <MapButton label={off ? 'Near me. Location is off' : 'Near me'} faint={off} onPress={() => void near()}>
            {locating ? <ActivityIndicator color={p.ink} /> : <Icon name="crosshair" color={p.ink} />}
          </MapButton>
        </MapButtons>
        <NorthButton ref={north} camera={camera} style={styles.north} />
      </View>
      <MapCredit bottom={(stopCode === null ? foot : stopFoot) + 6} />
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  controls: { position: 'absolute', right: 16 },
  north: { marginTop: 10 },
});
