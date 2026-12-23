import { Camera, GeoJSONSource, Layer, Map, Marker } from '@maplibre/maplibre-react-native';
import type { CameraRef } from '@maplibre/maplibre-react-native';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View, useColorScheme } from 'react-native';
import { theme, type Point, type TripPlan } from '@transport/shared';
import { ONEMAP_ATTRIBUTION, oneMapStyle } from '../../lib/mapData';
import { legBounds, tripLinesGeoJSON, tripStopsGeoJSON } from '../../lib/rideView';

export type TripMapLabel = { key: string; name: string; at: Point };
export type TripMapProps = {
  plan: TripPlan;
  legIndex: number;
  /** Where the rider is now. */
  marker: Point;
  /** Follow mode's rotation, degrees from north. */
  bearing: number;
  labels: TripMapLabel[];
};

const mapStyle = oneMapStyle();
const FOLLOW = { zoom: 16, pitch: 50 };
const EDGE = 40;

/**
 * The whole trip drawn on the OneMap tiles. Follow (default) tracks the marker tilted, rotated to the direction of
 * travel and placed in the lower third; Overview fits the current leg north up. Panning in Follow offers "Re-centre".
 * Loaded only outside Expo Go, which has no MapLibre native code.
 */
export default function TripMap({ plan, legIndex, marker, bearing, labels }: TripMapProps) {
  const p = useColorScheme() === 'dark' ? theme.dark : theme.light;
  const camera = useRef<CameraRef>(null);
  const [mode, setMode] = useState<'follow' | 'overview'>('follow');
  const [detached, setDetached] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [height, setHeight] = useState(0);
  const lines = useMemo(() => tripLinesGeoJSON(plan), [plan]);
  const dots = useMemo(() => tripStopsGeoJSON(plan), [plan]);
  const leg = plan.legs[legIndex];
  const bounds = useMemo(() => legBounds(leg), [leg]);

  const follow = useCallback(() => {
    camera.current?.easeTo({
      center: [marker.lng, marker.lat],
      ...FOLLOW,
      bearing,
      // Half the height as top padding puts the marker three quarters of the way down: the stops ahead show above.
      padding: { top: height / 2, right: 0, bottom: 0, left: 0 },
      duration: 800,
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
            style={{ lineColor: ['get', 'color'], lineWidth: 5, lineCap: 'round', lineJoin: 'round' }}
          />
          <Layer
            id="trip-walk"
            type="line"
            filter={['==', ['get', 'kind'], 'walk']}
            style={{ lineColor: ['get', 'color'], lineWidth: 3, lineDasharray: [1, 2], lineCap: 'round' }}
          />
        </GeoJSONSource>
        <GeoJSONSource id="trip-stops" data={dots}>
          <Layer
            id="trip-stop-dots"
            type="circle"
            style={{ circleRadius: 4, circleColor: '#ffffff', circleStrokeColor: theme.accent, circleStrokeWidth: 2 }}
          />
        </GeoJSONSource>
        {labels.map((l) => (
          <Marker key={l.key} id={`label-${l.key}`} lngLat={[l.at.lng, l.at.lat]} anchor="bottom" offset={[0, -8]}>
            <View style={[styles.label, { backgroundColor: p.panel, borderColor: p.line }]}>
              <Text style={{ color: p.ink, fontSize: 12, fontWeight: '600' }} numberOfLines={1}>
                {l.name}
              </Text>
            </View>
          </Marker>
        ))}
        <Marker id="rider" lngLat={[marker.lng, marker.lat]} anchor="center">
          <View style={styles.rider} accessibilityLabel="You are here" />
        </Marker>
      </Map>

      <View style={styles.controls}>
        <Pressable
          onPress={toggle}
          accessibilityRole="button"
          style={[styles.control, { backgroundColor: p.panel, borderColor: p.line }]}
        >
          <Text style={{ color: p.ink, fontWeight: '600' }}>{mode === 'follow' ? 'Overview' : 'Follow'}</Text>
        </Pressable>
        {mode === 'follow' && detached ? (
          <Pressable
            onPress={() => setDetached(false)}
            accessibilityRole="button"
            style={[styles.control, { backgroundColor: p.panel, borderColor: p.line }]}
          >
            <Text style={{ color: p.ink, fontWeight: '600' }}>Re-centre</Text>
          </Pressable>
        ) : null}
      </View>

      <Text
        style={[styles.credit, { color: p.ink, backgroundColor: p.panel }]}
        accessibilityLabel="Map data © OneMap, © Singapore Land Authority"
      >
        {ONEMAP_ATTRIBUTION}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  controls: { position: 'absolute', top: 12, right: 12, gap: 8, alignItems: 'flex-end' },
  control: { paddingHorizontal: 14, paddingVertical: 8, borderWidth: 1, borderRadius: 999 },
  label: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: theme.radius, borderWidth: 1, maxWidth: 160 },
  rider: {
    width: 18, height: 18, borderRadius: 9, backgroundColor: theme.focus, borderWidth: 3, borderColor: '#ffffff',
  },
  credit: {
    position: 'absolute', left: 8, bottom: 8, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4,
    fontSize: 11, opacity: 0.9,
  },
});
