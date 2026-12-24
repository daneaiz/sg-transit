import { Camera, GeoJSONSource, Layer, Map } from '@maplibre/maplibre-react-native';
import type { CameraRef } from '@maplibre/maplibre-react-native';
import { useMemo, useRef } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { stops, theme, type Point, type Station } from '@transport/shared';
import { ISLAND, ONEMAP_ATTRIBUTION, QUEST_COLORS, oneMapStyle, pointsGeoJSON, stopsGeoJSON } from '../../lib/mapData';

export type QuestMapProps = { /** Codes of the stops collected. */ lit: Set<string>; stations: Station[]; me: Point | null };

const mapStyle = oneMapStyle('Night');
const NEAR_ME_ZOOM = 14.5;

/** Every bus stop in Singapore as a faint dot, with collected ones lit. Starts on the whole island. */
export default function QuestMap({ lit, stations, me }: QuestMapProps) {
  const camera = useRef<CameraRef>(null);
  const all = useMemo(() => stopsGeoJSON(stops), []);
  const collected = useMemo(() => stopsGeoJSON(stops.filter((s) => lit.has(s.code))), [lit]);
  const trains = useMemo(() => pointsGeoJSON(stations), [stations]);
  const here = useMemo(() => pointsGeoJSON(me ? [me] : []), [me]);

  return (
    <View style={styles.fill}>
      <Map style={styles.fill} mapStyle={mapStyle} attribution logo={false}>
        <Camera ref={camera} initialViewState={{ bounds: ISLAND }} />
        <GeoJSONSource id="all-stops" data={all}>
          <Layer
            id="unlit"
            type="circle"
            style={{ circleRadius: ['interpolate', ['linear'], ['zoom'], 10, 0.8, 14, 4], circleColor: QUEST_COLORS.unlit, circleOpacity: 0.55 }}
          />
        </GeoJSONSource>
        <GeoJSONSource id="lit-stops" data={collected}>
          <Layer
            id="glow"
            type="circle"
            style={{ circleRadius: ['interpolate', ['linear'], ['zoom'], 10, 6, 14, 18], circleColor: theme.accent, circleOpacity: 0.3, circleBlur: 1 }}
          />
          <Layer
            id="lit"
            type="circle"
            style={{ circleRadius: ['interpolate', ['linear'], ['zoom'], 10, 2, 14, 6], circleColor: theme.accent }}
          />
        </GeoJSONSource>
        {/* Stations are bigger, with a white ring, so they stand out from stops. */}
        <GeoJSONSource id="lit-stations" data={trains}>
          <Layer
            id="station-glow"
            type="circle"
            style={{ circleRadius: ['interpolate', ['linear'], ['zoom'], 10, 10, 14, 26], circleColor: theme.accent, circleOpacity: 0.35, circleBlur: 1 }}
          />
          <Layer
            id="station"
            type="circle"
            style={{
              circleRadius: ['interpolate', ['linear'], ['zoom'], 10, 3.5, 14, 9],
              circleColor: theme.accent, circleStrokeColor: '#ffffff', circleStrokeWidth: 1.5,
            }}
          />
        </GeoJSONSource>
        <GeoJSONSource id="me" data={here}>
          <Layer
            id="me-dot"
            type="circle"
            style={{ circleRadius: 6, circleColor: theme.alert, circleStrokeColor: '#ffffff', circleStrokeWidth: 2 }}
          />
        </GeoJSONSource>
      </Map>
      <View style={styles.controls}>
        {me ? (
          <Control label="Near me" onPress={() => camera.current?.flyTo({ center: [me.lng, me.lat], zoom: NEAR_ME_ZOOM, duration: 1200 })} />
        ) : null}
        <Control label="Whole island" onPress={() => camera.current?.fitBounds(ISLAND, { duration: 1200 })} />
      </View>
      <Text style={styles.credit} accessibilityLabel="Map data © OneMap, © Singapore Land Authority">{ONEMAP_ATTRIBUTION}</Text>
    </View>
  );
}

function Control({ label, onPress }: { label: string; onPress(): void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={styles.control}>
      <Text style={styles.controlText}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: QUEST_COLORS.sea },
  controls: { position: 'absolute', right: 12, bottom: 28, gap: 8, alignItems: 'flex-end' },
  control: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 14, borderRadius: 999, backgroundColor: theme.dark.panel },
  controlText: { color: '#fff', fontSize: 14, fontWeight: '700' },
  credit: { position: 'absolute', left: 8, bottom: 6, color: theme.dark.mute, fontSize: 11 },
});
