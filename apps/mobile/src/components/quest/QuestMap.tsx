import { Camera, GeoJSONSource, Images, Layer, Map } from '@maplibre/maplibre-react-native';
import type { CameraRef } from '@maplibre/maplibre-react-native';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { distanceKm, inSingapore, stations as allStations, stops, type Point, type Station } from '@transport/shared';
import { MeMark } from '../MeMark';
import { ISLAND, islandPadding, pointsGeoJSON, stopsGeoJSON } from '../../lib/mapData';
import { MAP_ICONS } from '../../lib/mapIcons';
import { exploreLook, signLook } from '../../lib/mapLayers';
import { osmStyle } from '../../lib/osmStyle';
import { exitDots, stationDots, stationNumbers } from '../../lib/stationMap';
import { useMapLoaded } from '../../hooks/useMapLoaded';
import { useMapLook } from '../../hooks/useMapLook';
import { MapVeil } from '../ui/MapVeil';
import type { NorthRef } from '../ui/NorthButton';
import type { LocationState } from '../../lib/tripLocation';
import { MapControls } from './MapControls';
import { Stations, Streets } from './Network';

export type QuestMapProps = {
  /** Codes of the stops collected. */
  lit: Set<string>;
  /** The stations collected. */
  stations: Station[];
  me: Point | null;
  /** Where the phone last was, perhaps out of date: the map opens there until it is found. */
  lastPlace: Point | null;
  /** How much of the map's top is covered, in points. */
  top: number;
  location: LocationState;
  /** Looks for the phone, asking for permission if need be. */
  onLocate(): Promise<Point | null>;
  /** How far in the map's credit starts, when something is in its place. */
  creditLeft?: number;
};

/** About a kilometre and a half across: the streets and stops within a walk. */
const NEAR_ME_ZOOM = 14.3;
/** From here in, stations have their numbers beside them: just before where the map opens. */
const SIGNS_FROM = 14;
const NAMES = stationDots(new Set());
const NUMBERS = stationNumbers(allStations);
const EXITS = exitDots(allStations.map((s) => s.name));
/** Further than this from where the map opened, the rider would be off its middle. */
const RECENTRE_KM = 0.1;
/** Where the rider last was, so that coming back to this tab opens there at once. */
let lastMe: Point | null = null;

/**
 * Singapore as a line map: every street with a bus, and the stops collected in yellow, with the real streets close up.
 * Opens close in on the rider, or on the whole island if the phone has never been found.
 */
export default function QuestMap(props: QuestMapProps) {
  const map = useMapLook();
  return <Board key={map.mode} {...props} map={map} />;
}

function Board({ lit, stations, me, lastPlace, top, location, onLocate, creditLeft, map }: QuestMapProps & { map: ReturnType<typeof useMapLook> }) {
  const { look, colors, mode } = map;
  const style = useMemo(() => osmStyle(mode, { stationNamesUntil: SIGNS_FROM, buildings: true }), [mode]);
  const { exit, exitsFrom } = useMemo(() => exploreLook(mode, colors, false), [mode, colors]);
  const sign = useMemo(() => signLook(mode, colors, 'beside'), [mode, colors]);
  const camera = useRef<CameraRef>(null);
  const north = useRef<NorthRef>(null);
  const collected = useMemo(() => stopsGeoJSON(stops.filter((s) => lit.has(s.code))), [lit]);
  const trains = useMemo(() => pointsGeoJSON(stations), [stations]);

  const [size, setSize] = useState({ width: 0, height: 0 });
  const { ready, finished, onFinished } = useMapLoaded();
  const [start] = useState(() => [me, lastMe, lastPlace].find((at) => at && inSingapore(at)) ?? null);
  // opening: the island, until the phone is found. island: asked for, so it stays, whatever the map's size.
  // near: on the rider. free: wherever they have moved the map to.
  const view = useRef<'opening' | 'near' | 'island' | 'free'>(start ? 'near' : 'opening');
  const centre = useRef(start);

  const showIsland = useCallback((duration: number) => {
    camera.current?.fitBounds(ISLAND, { padding: islandPadding(size, top), duration });
  }, [size, top]);

  // The map changes height with what is below it.
  useEffect(() => {
    if (view.current === 'opening' || view.current === 'island') showIsland(0);
  }, [showIsland]);

  const nearMe = useCallback((at: Point) => {
    view.current = 'near';
    centre.current = at;
    camera.current?.flyTo({
      center: [at.lng, at.lat], zoom: NEAR_ME_ZOOM, padding: { top, right: 0, bottom: 0, left: 0 }, duration: 1200,
    });
  }, [top]);

  useEffect(() => {
    if (!me || !inSingapore(me)) return;
    lastMe = me;
    if (!ready) return;
    const off = !centre.current || distanceKm(centre.current, me) > RECENTRE_KM;
    if (view.current === 'opening' || (view.current === 'near' && off)) nearMe(me);
  }, [me, ready, nearMe]);

  const wholeIsland = () => {
    view.current = 'island';
    showIsland(1200);
  };

  return (
    <View style={[styles.fill, { backgroundColor: colors.ground }]} onLayout={(e) => setSize(e.nativeEvent.layout)}>
      {size.height > 0 ? (
        <Map
          style={styles.fill}
          mapStyle={style}
          attribution={false}
          logo={false}
          onDidFinishLoadingMap={onFinished}
          onRegionWillChange={(e) => {
            if (e.nativeEvent.userInteraction) view.current = 'free';
          }}
          onRegionIsChanging={(e) => north.current?.see(e)} onRegionDidChange={(e) => north.current?.see(e)}
        >
          <Camera
            ref={camera}
            initialViewState={
              start
                ? { center: [start.lng, start.lat], zoom: NEAR_ME_ZOOM, padding: { top, right: 0, bottom: 0, left: 0 } }
                : { bounds: ISLAND, padding: islandPadding(size, top) }
            }
          />
          <Images images={MAP_ICONS[mode]} />
          <Streets look={look} alone={ready && !finished} />
          <GeoJSONSource id="station-light" data={trains}>
            <Layer id="station-glow" type="circle" style={look.bigGlow} />
          </GeoJSONSource>
          <GeoJSONSource id="lit-stops" data={collected}>
            <Layer id="stop-glow" type="circle" style={look.glow} />
            <Layer id="lit-stop" type="circle" style={look.litDot} />
          </GeoJSONSource>
          <GeoJSONSource id="exits" data={EXITS}>
            <Layer id="exit" type="symbol" minzoom={exitsFrom} style={exit} />
          </GeoJSONSource>
          <Stations look={look} />
          <GeoJSONSource id="lit-stations" data={trains}>
            <Layer id="lit-station" type="circle" style={look.litStation} />
          </GeoJSONSource>
          <GeoJSONSource id="station-numbers" data={NUMBERS}>
            <Layer id="station-number" type="symbol" minzoom={SIGNS_FROM} style={sign.number} />
          </GeoJSONSource>
          <GeoJSONSource id="station-titles" data={NAMES}>
            <Layer id="station-title" type="symbol" minzoom={SIGNS_FROM} style={sign.name} />
          </GeoJSONSource>
          <MeMark at={me} look={look} />
        </Map>
      ) : null}
      <MapVeil ready={ready} colors={colors} top={top} />
      <MapControls camera={camera} north={north} me={me} location={location} onLocate={onLocate} onNear={nearMe} onIsland={wholeIsland} creditLeft={creditLeft} />
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
});
