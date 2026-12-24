import { Camera, GeoJSONSource, Layer, Map } from '@maplibre/maplibre-react-native';
import type { CameraRef } from '@maplibre/maplibre-react-native';
import * as Location from 'expo-location';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View, useColorScheme } from 'react-native';
import { stops, theme } from '@transport/shared';
import { getDeviceLocation } from '../lib/deviceLocation';
import { locateTarget, oneMapStyle, stopsGeoJSON } from '../lib/mapData';

const mapStyle = oneMapStyle();
const SG = locateTarget(null);

/** `selected` is the code of the stop shown in gold; `onSelect` gets the tapped stop, or null for the bare map. */
export default function StopMap({ selected, onSelect }: { selected: string | null; onSelect(code: string | null): void }) {
  const p = useColorScheme() === 'dark' ? theme.dark : theme.light;
  const camera = useRef<CameraRef>(null);
  const data = useMemo(() => stopsGeoJSON(stops), []);
  const [locating, setLocating] = useState(false);
  const lastStopPress = useRef(0);

  // Centre on the user at start, only if permission was already granted (never prompts here).
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const perm = await Location.getForegroundPermissionsAsync();
        if (perm.status !== 'granted') return;
        const loc = await getDeviceLocation();
        if (cancelled || !loc) return;
        const target = locateTarget(loc);
        camera.current?.flyTo({ center: target.center, zoom: target.zoom, duration: 1000 });
      } catch {
        // stay on the Singapore overview
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  async function locate() {
    if (locating) return;
    setLocating(true);
    const target = locateTarget(await getDeviceLocation());
    setLocating(false);
    camera.current?.flyTo({ center: target.center, zoom: target.zoom, duration: 1500 });
  }

  return (
    <View style={styles.fill}>
      <Map
        style={styles.fill}
        mapStyle={mapStyle}
        attribution
        logo={false}
        onPress={() => {
          // A stop tap can also reach the map; don't let it clear the stop just picked.
          if (Date.now() - lastStopPress.current > 300) onSelect(null);
        }}
      >
        <Camera ref={camera} initialViewState={{ center: SG.center, zoom: SG.zoom }} />
        <GeoJSONSource
          id="stops"
          data={data}
          hitbox={{ top: 12, right: 12, bottom: 12, left: 12 }}
          onPress={(e) => {
            const props = e.nativeEvent.features[0]?.properties;
            if (!props) return;
            lastStopPress.current = Date.now();
            onSelect(String(props.code));
          }}
        >
          <Layer
            id="stop-dots"
            type="circle"
            minzoom={16}
            style={{
              circleRadius: 6,
              circleColor: ['case', ['==', ['get', 'code'], selected ?? ''], theme.gold, theme.accent],
              circleStrokeColor: '#ffffff',
              circleStrokeWidth: 1.5,
            }}
          />
        </GeoJSONSource>
      </Map>

      <Pressable
        onPress={locate}
        accessibilityRole="button"
        accessibilityLabel="Locate me"
        style={[styles.locate, { backgroundColor: p.panel, borderColor: p.line }]}
      >
        <Text style={{ color: p.ink, fontWeight: '600' }}>{locating ? 'Locating…' : 'Locate me'}</Text>
      </Pressable>

      <Text
        style={[styles.credit, { color: p.ink, backgroundColor: p.panel }]}
        accessibilityLabel="Map data © OneMap, © Singapore Land Authority"
      >
        © OneMap © Singapore Land Authority
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  locate: {
    position: 'absolute',
    top: 8,
    right: 8,
    paddingHorizontal: 14,
    minHeight: 44,
    justifyContent: 'center',
    borderWidth: 1,
    borderRadius: 999,
  },
  credit: {
    position: 'absolute',
    left: 8,
    bottom: 8,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    fontSize: 11,
    opacity: 0.9,
  },
});
