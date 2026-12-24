import { Camera, GeoJSONSource, Layer, Map, Marker } from '@maplibre/maplibre-react-native';
import type { CameraRef } from '@maplibre/maplibre-react-native';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { theme, type Point, type TripPlan } from '@transport/shared';
import { useGlide } from '../../hooks/useGlide';
import { linesGeoJSON, oneMapStyle } from '../../lib/mapData';
import { LINE_LOOK } from '../../lib/mapLayers';
import { legBounds, tripLinesGeoJSON, tripStopsGeoJSON } from '../../lib/rideView';
import { Icon } from '../ui/Icons';
import { MapButton, MapButtons } from '../ui/MapButton';
import { MapCredit } from '../ui/MapCredit';
import { MapVeil } from '../ui/MapVeil';
import { Text } from '../ui/Text';

export type TripMapLabel = { key: string; name: string; at: Point };
export type TripMapProps = {
  plan: TripPlan;
  legIndex: number;
  /** Where the rider is now. */
  marker: Point;
  /** Follow mode's rotation, degrees from north. */
  bearing: number;
  /** What has been ridden so far. */
  passed: Point[][];
  labels: TripMapLabel[];
};

const mapStyle = oneMapStyle();
const FOLLOW = { zoom: 15.5, pitch: 0 };
const EDGE = 40;
const FOLLOW_MS = 800;

/**
 * The whole trip drawn on the OneMap tiles, yellow where it has been ridden. Follow (default) tracks the marker, rotated to the direction of
 * travel and placed in the lower third; Overview fits the current leg north up. Panning in Follow offers a way back.
 * Loaded only outside Expo Go, which has no MapLibre native code.
 */
export default function TripMap({ plan, legIndex, marker, bearing, passed, labels }: TripMapProps) {
  const camera = useRef<CameraRef>(null);
  const [mode, setMode] = useState<'follow' | 'overview'>('follow');
  const [detached, setDetached] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [height, setHeight] = useState(0);
  const lines = useMemo(() => tripLinesGeoJSON(plan), [plan]);
  const dots = useMemo(() => tripStopsGeoJSON(plan), [plan]);
  const done = useMemo(() => linesGeoJSON(passed), [passed]);
  const leg = plan.legs[legIndex];
  const bounds = useMemo(() => legBounds(leg), [leg]);

  const follow = useCallback(() => {
    camera.current?.easeTo({
      center: [marker.lng, marker.lat],
      ...FOLLOW,
      bearing,
      // Half the height as top padding puts the marker three quarters of the way down: the stops ahead show above.
      padding: { top: height / 2, right: 0, bottom: 0, left: 0 },
      duration: FOLLOW_MS,
    });
  }, [marker.lat, marker.lng, bearing, height]);

  useEffect(() => {
    if (loaded && mode === 'follow' && !detached) follow();
  }, [loaded, mode, detached, follow]);

  useEffect(() => {
    if (!loaded || mode !== 'overview') return;
    camera.current?.fitBounds(bounds, {
      pitch: 0, bearing: 0, padding: { top: EDGE, right: EDGE, bottom: EDGE, left: EDGE }, duration: 800,
    });
  }, [loaded, mode, bounds]);

  const toggle = () => {
    setDetached(false);
    setMode(mode === 'follow' ? 'overview' : 'follow');
  };

  return (
    <View style={styles.fill} onLayout={(e) => setHeight(e.nativeEvent.layout.height)}>
      <Map
        style={styles.fill}
        mapStyle={mapStyle}
        attribution
        logo={false}
        onDidFinishLoadingMap={() => setLoaded(true)}
        onRegionWillChange={(e) => {
          if (e.nativeEvent.userInteraction && mode === 'follow') setDetached(true);
        }}
      >
        <Camera ref={camera} initialViewState={{ bounds }} />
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
          <Layer id="passed-edge" type="line" style={LINE_LOOK.litEdge} />
          <Layer id="passed-line" type="line" style={LINE_LOOK.lit} />
        </GeoJSONSource>
        <GeoJSONSource id="trip-stops" data={dots}>
          <Layer
            id="trip-stop-dots"
            type="circle"
            style={{ circleRadius: 5, circleColor: '#ffffff', circleStrokeColor: theme.map.ink, circleStrokeWidth: 3 }}
          />
        </GeoJSONSource>
        {labels.map((l) => (
          <Marker key={l.key} id={`label-${l.key}`} lngLat={[l.at.lng, l.at.lat]} anchor="bottom" offset={[0, -8]}>
            <View style={styles.label}>
              <Text style={styles.labelText} numberOfLines={1}>
                {l.name}
              </Text>
            </View>
          </Marker>
        ))}
        <Rider at={marker} />
      </Map>

      <MapVeil loaded={loaded} />
      <View style={styles.controls}>
        <MapButtons>
          <MapButton label={mode === 'follow' ? 'Show the whole leg' : 'Follow me'} onPress={toggle}>
            <Icon name={mode === 'follow' ? 'maximize' : 'crosshair'} size={mode === 'follow' ? 20 : 22} color={theme.map.ink} />
          </MapButton>
          {mode === 'follow' && detached ? (
            <MapButton label="Back to me" under onPress={() => setDetached(false)}>
              <Icon name="crosshair" color={theme.map.ink} />
            </MapButton>
          ) : null}
        </MapButtons>
      </View>
      <MapCredit />
    </View>
  );
}

/** Drawn by itself, so that only the dot is drawn again as it glides. */
function Rider({ at }: { at: Point }) {
  const { lat, lng } = useGlide(at, FOLLOW_MS);
  return (
    <Marker id="rider" lngLat={[lng, lat]} anchor="center">
      <View style={styles.halo} accessibilityLabel="You are here"><View style={styles.rider} /></View>
    </Marker>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  controls: { position: 'absolute', top: 12, right: 16 },
  label: { maxWidth: 160, paddingHorizontal: 7, paddingVertical: 2, borderRadius: 4, backgroundColor: theme.map.ink },
  labelText: { color: '#ffffff', fontSize: 13, fontWeight: '600' },
  halo: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: '#e1453540' },
  rider: { width: 20, height: 20, borderRadius: 10, backgroundColor: theme.alert, borderWidth: 3, borderColor: '#ffffff' },
});
