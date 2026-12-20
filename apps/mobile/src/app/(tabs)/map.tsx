import { Camera, GeoJSONSource, Layer, Map } from '@maplibre/maplibre-react-native';
import type { CameraRef } from '@maplibre/maplibre-react-native';
import { router } from 'expo-router';
import * as Location from 'expo-location';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View, useColorScheme } from 'react-native';
import { stops, theme } from '@transport/shared';
import { AlertBanner } from '../../components/AlertBanner';
import { getDeviceLocation } from '../../lib/deviceLocation';
import { locateTarget, oneMapStyle, stopsGeoJSON } from '../../lib/mapData';

type Selected = { code: string; name: string };

const mapStyle = oneMapStyle();
const SG = locateTarget(null);

export default function MapScreen() {
  const p = useColorScheme() === 'dark' ? theme.dark : theme.light;
  const camera = useRef<CameraRef>(null);
  const data = useMemo(() => stopsGeoJSON(stops), []);
  const [selected, setSelected] = useState<Selected | null>(null);
  const [locating, setLocating] = useState(false);
  const [sheetHeight, setSheetHeight] = useState(0);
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
      <AlertBanner />
      <View style={styles.fill}>
      <Map
        style={styles.fill}
        mapStyle={mapStyle}
        attribution
        logo={false}
        onPress={() => {
          // A stop tap can also reach the map; don't let it close the sheet it just opened.
          if (Date.now() - lastStopPress.current > 300) setSelected(null);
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
            setSelected({ code: String(props.code), name: String(props.name) });
          }}
        >
          <Layer
            id="stop-dots"
            type="circle"
            minzoom={16}
            style={{
              circleRadius: 6,
              circleColor: theme.accent,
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
        style={[styles.credit, { color: p.ink, backgroundColor: p.panel, bottom: selected ? sheetHeight + 8 : 8 }]}
        accessibilityLabel="Map data © OneMap, © Singapore Land Authority"
      >
        © OneMap © Singapore Land Authority
      </Text>

      {selected && (
        <View
          onLayout={(e) => setSheetHeight(e.nativeEvent.layout.height)}
          style={[styles.sheet, { backgroundColor: p.panel, borderColor: p.line }]}
        >
          <Text style={[styles.name, { color: p.ink }]}>{selected.name}</Text>
          <Text style={{ color: p.mute }}>Stop {selected.code}</Text>
          <Pressable
            onPress={() => router.push(`/stop/${selected.code}`)}
            accessibilityRole="button"
            style={[styles.go, { backgroundColor: theme.accent }]}
          >
            <Text style={styles.goText}>View arrivals</Text>
          </Pressable>
        </View>
      )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  locate: {
    position: 'absolute',
    top: 16,
    right: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderWidth: 1,
    borderRadius: 999,
  },
  credit: {
    position: 'absolute',
    left: 8,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    fontSize: 11,
    opacity: 0.9,
  },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    padding: 16,
    paddingBottom: 24,
    gap: 4,
    borderTopWidth: 1,
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
  },
  name: { fontSize: 18, fontWeight: '700' },
  go: { marginTop: 10, paddingVertical: 12, borderRadius: 10, alignItems: 'center' },
  goText: { color: '#ffffff', fontWeight: '700' },
});
