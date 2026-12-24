import { Camera, GeoJSONSource, Layer, Map } from '@maplibre/maplibre-react-native';
import type { CameraRef } from '@maplibre/maplibre-react-native';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { inSingapore, stops, theme, type Point, type Station } from '@transport/shared';
import { ISLAND, islandPadding, lineMapStyle, linesGeoJSON, litPairs, pointsGeoJSON, stopsGeoJSON } from '../../lib/mapData';
import { LINE_LOOK, LIT_STATION } from '../../lib/mapLayers';
import { PAIRS } from '../../lib/network';
import type { LocationState } from '../../lib/tripLocation';
import { MapCredit } from '../ui/MapCredit';
import { MapControls } from './MapControls';
import { Stations, Streets } from './Network';

export type QuestMapProps = {
  /** Codes of the stops collected. */
  lit: Set<string>;
  /** The stations collected. */
  stations: Station[];
  me: Point | null;
  /** How much of the map's top is covered, in points. */
  top: number;
  location: LocationState;
  /** Looks for the phone, asking for permission if need be. */
  onLocate(): Promise<Point | null>;
};

const mapStyle = lineMapStyle();
const NEAR_ME_ZOOM = 12.3;
/** Where the rider last was, so that coming back to this tab opens there at once. */
let lastMe: Point | null = null;

/**
 * Singapore as a line map: every street with a bus in white, and those ridden in yellow. Opens near the rider, or on
 * the whole island until the phone is found.
 */
export default function QuestMap({ lit, stations, me, top, location, onLocate }: QuestMapProps) {
  const camera = useRef<CameraRef>(null);
  const ridden = useMemo(() => linesGeoJSON(litPairs(PAIRS, lit)), [lit]);
  const collected = useMemo(() => stopsGeoJSON(stops.filter((s) => lit.has(s.code))), [lit]);
  const trains = useMemo(() => pointsGeoJSON(stations), [stations]);
  const here = useMemo(() => pointsGeoJSON(me ? [me] : []), [me]);

  const [size, setSize] = useState({ width: 0, height: 0 });
  const [loaded, setLoaded] = useState(false);
  const [start] = useState(() => (me && inSingapore(me) ? me : lastMe));
  // opening: the island, until the phone is found. island: asked for, so it stays, whatever the map's size.
  // free: near the rider, or wherever they have moved the map to.
  const view = useRef<'opening' | 'island' | 'free'>(start ? 'free' : 'opening');

  const showIsland = useCallback((duration: number) => {
    camera.current?.fitBounds(ISLAND, { padding: islandPadding(size, top), duration });
  }, [size, top]);

  // The map changes height with what is below it.
  useEffect(() => {
    if (view.current !== 'free') showIsland(0);
  }, [showIsland]);

  const nearMe = useCallback((at: Point) => {
    view.current = 'free';
    camera.current?.flyTo({
      center: [at.lng, at.lat], zoom: NEAR_ME_ZOOM, padding: { top, right: 0, bottom: 0, left: 0 }, duration: 1200,
    });
  }, [top]);

  useEffect(() => {
    if (!me || !inSingapore(me)) return;
    lastMe = me;
    if (loaded && view.current === 'opening') nearMe(me);
  }, [me, loaded, nearMe]);

  const wholeIsland = () => {
    view.current = 'island';
    showIsland(1200);
  };

  return (
    <View style={styles.fill} onLayout={(e) => setSize(e.nativeEvent.layout)}>
      {size.height > 0 ? (
        <Map
          style={styles.fill}
          mapStyle={mapStyle}
          attribution
          logo={false}
          onDidFinishLoadingMap={() => setLoaded(true)}
          onRegionWillChange={(e) => {
            if (e.nativeEvent.userInteraction) view.current = 'free';
          }}
        >
          <Camera
            ref={camera}
            initialViewState={
              start
                ? { center: [start.lng, start.lat], zoom: NEAR_ME_ZOOM, padding: { top, right: 0, bottom: 0, left: 0 } }
                : { bounds: ISLAND, padding: islandPadding(size, top) }
            }
          />
          <Streets />
          <GeoJSONSource id="ridden" data={ridden}>
            <Layer id="ridden-edge" type="line" style={LINE_LOOK.litEdge} />
            <Layer id="ridden-line" type="line" style={LINE_LOOK.lit} />
          </GeoJSONSource>
          <Stations />
          <GeoJSONSource id="lit-stops" data={collected}>
            <Layer id="lit-stop" type="circle" style={LINE_LOOK.litStop} />
          </GeoJSONSource>
          <GeoJSONSource id="lit-stations" data={trains}>
            <Layer id="lit-station" type="circle" style={LIT_STATION} />
          </GeoJSONSource>
          <GeoJSONSource id="me" data={here}>
            <Layer id="me-halo" type="circle" style={LINE_LOOK.halo} />
            <Layer id="me-dot" type="circle" style={LINE_LOOK.me} />
          </GeoJSONSource>
        </Map>
      ) : null}
      <MapCredit bottom={22} />
      <MapControls me={me} location={location} onLocate={onLocate} onNear={nearMe} onIsland={wholeIsland} />
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: theme.map.ground },
});
