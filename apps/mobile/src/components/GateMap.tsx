import { Camera, Map } from '@maplibre/maplibre-react-native';
import type { CameraRef } from '@maplibre/maplibre-react-native';
import { useEffect, useImperativeHandle, useRef, useState, type Ref } from 'react';
import { StyleSheet, View } from 'react-native';
import type { Point } from '@transport/shared';
import { useMapLoaded } from '../hooks/useMapLoaded';
import { useMapLook } from '../hooks/useMapLook';
import { usePalette } from '../hooks/usePalette';
import { locateTarget } from '../lib/mapData';
import { MeMark } from './MeMark';
import { ShortcutIcon } from './ui/Icons';
import { MapCredit } from './ui/MapCredit';
import { MapVeil } from './ui/MapVeil';

export type GateMapRef = { goTo(at: Point): void };
export type GateMapProps = {
  ref?: Ref<GateMapRef>;
  /** Where to open. null: not known yet. */
  start: Point | null;
  me: Point | null;
  /** How much of the map's foot is covered, in points. */
  foot: number;
  /** Where the pin is, each time the map comes to rest. */
  onRest(at: Point, zoom: number): void;
};

const CLOSE = 17;

/** A map to move under a pin that stays in the middle. */
export default function GateMap(props: GateMapProps) {
  const map = useMapLook();
  return <Board key={map.mode} {...props} map={map} />;
}

function Board({ ref, start, me, foot, onRest, map }: GateMapProps & { map: ReturnType<typeof useMapLook> }) {
  const p = usePalette();
  const { colors, look } = map;
  const camera = useRef<CameraRef>(null);
  const { ready, onFinished } = useMapLoaded();
  const [view] = useState(() => ({ ...locateTarget(start), ...(start && { zoom: CLOSE }) }));
  const settled = useRef(start !== null);
  const goTo = (at: Point) => {
    settled.current = true;
    camera.current?.flyTo({ center: [at.lng, at.lat], zoom: CLOSE, duration: 1000 });
  };
  useImperativeHandle(ref, () => ({ goTo }));
  // Goes to the rider once, when they are first found, unless they have started looking around.
  useEffect(() => {
    if (ready && !settled.current && start) goTo(start);
  }, [ready, start]);
  return (
    <View style={[styles.fill, { backgroundColor: colors.ground }]}>
      <Map
        style={styles.fill}
        mapStyle={map.style}
        attribution={false}
        logo={false}
        // Leaning or turning it would only make the spot harder to hit.
        touchPitch={false}
        touchRotate={false}
        onDidFinishLoadingMap={onFinished}
        onRegionWillChange={(e) => {
          if (e.nativeEvent.userInteraction) settled.current = true;
        }}
        onRegionDidChange={(e) => {
          const { center: [lng, lat], zoom } = e.nativeEvent;
          onRest({ lat, lng }, zoom);
        }}
      >
        <Camera ref={camera} initialViewState={view} />
        <MeMark at={me} look={look} />
      </Map>
      <MapVeil ready={ready} colors={colors} />
      <View pointerEvents="none" style={styles.middle}>
        {/* Its foot stands on the middle of the map. */}
        <View style={styles.pin}>
          <View style={[styles.head, { backgroundColor: p.button, borderColor: p.onButton }]}><ShortcutIcon size={26} color={p.onButton} /></View>
          <View style={[styles.stalk, { backgroundColor: p.button }]} />
        </View>
      </View>
      <MapCredit bottom={foot + 6} />
    </View>
  );
}

const HEAD = 52;
const STALK = 26;

const styles = StyleSheet.create({
  fill: { flex: 1 },
  middle: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  pin: { alignItems: 'center', height: HEAD + STALK, marginBottom: HEAD + STALK },
  head: { width: HEAD, height: HEAD, borderRadius: HEAD / 2, borderWidth: 3, alignItems: 'center', justifyContent: 'center' },
  stalk: { width: 4, height: STALK, borderBottomLeftRadius: 2, borderBottomRightRadius: 2 },
});
