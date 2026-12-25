import { Camera, GeoJSONSource, Layer, Map } from '@maplibre/maplibre-react-native';
import type { CameraRef } from '@maplibre/maplibre-react-native';
import * as Location from 'expo-location';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { stops, theme, type Point } from '@transport/shared';
import { getDeviceLocation, refineDeviceLocation } from '../lib/deviceLocation';
import { locateTarget, oneMapStyle, pointsGeoJSON, stopsGeoJSON } from '../lib/mapData';
import { useMapLoaded } from '../hooks/useMapLoaded';
import { LINE_LOOK } from '../lib/mapLayers';
import { Icon } from './ui/Icons';
import { MapButton, MapButtons } from './ui/MapButton';
import { MapCredit } from './ui/MapCredit';
import { MapVeil } from './ui/MapVeil';

const mapStyle = oneMapStyle();
const SG = locateTarget(null);

/** `selected` is the code of the stop shown filled in; `onSelect` gets the tapped stop, or null for the bare map. */
export default function StopMap({ selected, onSelect }: { selected: string | null; onSelect(code: string | null): void }) {
  const camera = useRef<CameraRef>(null);
  const data = useMemo(() => stopsGeoJSON(stops), []);
  const stopRefining = useRef<() => void>(() => {});
  const { ready, onFinished } = useMapLoaded();
  const [locating, setLocating] = useState(false);
  const [me, setMe] = useState<Point | null>(null);
  const here = useMemo(() => pointsGeoJSON(me ? [me] : []), [me]);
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
        setMe(loc);
        stopRefining.current = refineDeviceLocation(setMe);
        const target = locateTarget(loc);
        camera.current?.flyTo({ center: target.center, zoom: target.zoom, duration: 1000 });
      } catch {
        // stay on the Singapore overview
      }
    })();
    return () => {
      cancelled = true;
      stopRefining.current();
    };
  }, []);

  async function locate() {
    if (locating) return;
    setLocating(true);
    const loc = await getDeviceLocation();
    if (loc) {
      setMe(loc);
      stopRefining.current();
      stopRefining.current = refineDeviceLocation(setMe);
    }
    const target = locateTarget(loc);
    setLocating(false);
    camera.current?.flyTo({ center: target.center, zoom: target.zoom, duration: 1500 });
  }

  return (
    <View style={styles.fill}>
      <Map
        style={styles.fill}
        mapStyle={mapStyle}
        attribution={false}
        logo={false}
        onDidFinishLoadingMap={onFinished}
        onPress={() => {
          // A stop tap can also reach the map; don't let it clear the stop just picked.
          if (Date.now() - lastStopPress.current > 300) onSelect(null);
        }}
      >
        <Camera ref={camera} initialViewState={{ center: SG.center, zoom: SG.zoom }} />
        <GeoJSONSource id="me" data={here}>
          <Layer id="me-halo" type="circle" style={LINE_LOOK.halo} />
          <Layer id="me-dot" type="circle" style={LINE_LOOK.me} />
        </GeoJSONSource>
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
              circleRadius: 7,
              circleColor: ['case', ['==', ['get', 'code'], selected ?? ''], theme.map.ink, '#ffffff'],
              circleStrokeColor: theme.map.ink,
              circleStrokeWidth: 3,
            }}
          />
        </GeoJSONSource>
      </Map>

      <MapVeil ready={ready} ground={theme.map.ground} />
      <View style={styles.controls}>
        <MapButtons>
          <MapButton label="Near me" onPress={() => void locate()}>
            {locating ? <ActivityIndicator color={theme.map.ink} /> : <Icon name="crosshair" color={theme.map.ink} />}
          </MapButton>
        </MapButtons>
      </View>
      <MapCredit />
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  controls: { position: 'absolute', top: 16, right: 16 },
});
