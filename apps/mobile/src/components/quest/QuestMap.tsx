import { Camera, GeoJSONSource, Layer, Map } from '@maplibre/maplibre-react-native';
import type { CameraRef } from '@maplibre/maplibre-react-native';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { stops, theme, type Point, type Station } from '@transport/shared';
import { ISLAND, JOHOR_LAND, ONEMAP_ATTRIBUTION, QUEST_COLORS, islandPadding, oneMapStyle, pointsGeoJSON, stopsGeoJSON } from '../../lib/mapData';
import { FitIcon, LocateIcon } from './MapIcons';

export type QuestMapProps = {
  /** Codes of the stops collected. */
  lit: Set<string>;
  stations: Station[];
  me: Point | null;
  /** How much of the map's top is covered, in points. */
  top: number;
};

const mapStyle = oneMapStyle('Night');
const NEAR_ME_ZOOM = 14.5;

/** Every bus stop in Singapore as a faint dot, with collected ones lit. Starts on the whole island. */
export default function QuestMap({ lit, stations, me, top }: QuestMapProps) {
  const camera = useRef<CameraRef>(null);
  const all = useMemo(() => stopsGeoJSON(stops), []);
  const collected = useMemo(() => stopsGeoJSON(stops.filter((s) => lit.has(s.code))), [lit]);
  const trains = useMemo(() => pointsGeoJSON(stations), [stations]);
  const here = useMemo(() => pointsGeoJSON(me ? [me] : []), [me]);

  const [size, setSize] = useState({ width: 0, height: 0 });
  // Once the rider has moved the map, it is theirs: a change of size no longer brings the island back.
  const moved = useRef(false);

  const showIsland = useCallback((duration: number) => {
    camera.current?.fitBounds(ISLAND, { padding: islandPadding(size, top), duration });
  }, [size, top]);

  // The map gets shorter when the buses nearby arrive below it.
  useEffect(() => {
    if (!moved.current) showIsland(0);
  }, [showIsland]);

  const nearMe = (at: Point) => {
    moved.current = true;
    camera.current?.flyTo({
      center: [at.lng, at.lat], zoom: NEAR_ME_ZOOM, padding: { top, right: 0, bottom: 0, left: 0 }, duration: 1200,
    });
  };
  const wholeIsland = () => {
    moved.current = false;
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
          onRegionWillChange={(e) => {
            if (e.nativeEvent.userInteraction) moved.current = true;
          }}
        >
          <Camera ref={camera} initialViewState={{ bounds: ISLAND, padding: islandPadding(size, top) }} />
          <GeoJSONSource id="johor" data={JOHOR_LAND}>
            <Layer id="johor-land" type="fill" style={{ fillColor: QUEST_COLORS.land, fillAntialias: false }} />
          </GeoJSONSource>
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
      ) : null}
      <View style={styles.controls}>
        {me ? (
          <Control label="Near me" onPress={() => nearMe(me)}><LocateIcon /></Control>
        ) : null}
        <Control label="Whole island" onPress={wholeIsland}><FitIcon /></Control>
      </View>
      <Text style={styles.credit} accessibilityLabel="Map data © OneMap, © Singapore Land Authority">{ONEMAP_ATTRIBUTION}</Text>
    </View>
  );
}

function Control({ label, onPress, children }: { label: string; onPress(): void; children: ReactNode }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} style={styles.control}>
      {children}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: QUEST_COLORS.sea },
  controls: { position: 'absolute', right: 12, bottom: 28, gap: 8, alignItems: 'flex-end' },
  control: {
    width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 22,
    backgroundColor: theme.dark.panel,
  },
  credit: { position: 'absolute', left: 8, bottom: 6, color: theme.dark.mute, fontSize: 11 },
});
