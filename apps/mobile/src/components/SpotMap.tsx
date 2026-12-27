import { Camera, GeoJSONSource, Images, Layer, Map } from '@maplibre/maplibre-react-native';
import type { CameraRef } from '@maplibre/maplibre-react-native';
import { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { inSingapore, MIN_PER_KM, wayAlong, wayIn, type BusStop, type Point } from '@transport/shared';
import { useMapLoaded } from '../hooks/useMapLoaded';
import { useMapLook } from '../hooks/useMapLook';
import { usePinDrop } from '../hooks/usePinDrop';
import { pointsGeoJSON } from '../lib/mapData';
import { MAP_ICONS } from '../lib/mapIcons';
import { exploreLook } from '../lib/mapLayers';
import { SCREEN_MS, SPOT_MS } from '../lib/motion';
import { osmStyle } from '../lib/osmStyle';
import { spotView } from '../lib/spotView';
import type { BusPlace } from '../lib/stopView';
import { BusMark } from './BusMark';
import { Streets } from './quest/Network';
import { MapCredit } from './ui/MapCredit';
import { MapVeil } from './ui/MapVeil';

export type SpotMapProps = {
  stop: BusStop;
  me: Point | null;
  /** The bus the rider is waiting for, and where it is: null when not known. to: the stop its route ends at, when that is known. */
  bus?: { service: string; at: BusPlace | null; to?: string };
  width: number;
  height: number;
  /** Covered by the clock and the way back, in points. */
  top?: number;
  /** Can be moved around. Otherwise it is a picture. */
  moves?: boolean;
  /** Change this value to see the stop and the rider again, after moving around. */
  reset?: number;
};

/** Where one stop is, under a pin, where the rider is, and the bus on its way there, with the line it will take. */
export default function SpotMap(props: SpotMapProps) {
  const map = useMapLook();
  return <Board key={map.mode} {...props} map={map} />;
}

function Board({ stop, me, bus, width, height, top = 0, moves = false, reset = 0, map }: SpotMapProps & { map: ReturnType<typeof useMapLook> }) {
  const { mode, colors, look } = map;
  const camera = useRef<CameraRef>(null);
  const { ready, finished, onFinished } = useMapLoaded();
  const style = useMemo(() => osmStyle(mode, { buildings: true }), [mode]);
  const pin = useMemo(() => exploreLook(mode, colors, false).pin, [mode, colors]);
  const drop = usePinDrop(stop.code, ready, SCREEN_MS);
  const at = useMemo(() => pointsGeoJSON([stop]), [stop]);
  const here = useMemo(() => pointsGeoJSON(me ? [me] : []), [me]);
  const [lat, lng] = [bus?.at?.lat, bus?.at?.lng];
  const coming = useMemo(() => (lat === undefined || lng === undefined ? null : { lat, lng }), [lat, lng]);
  const [service, to] = [bus?.service, bus?.to];
  const line = useMemo(() => (service === undefined ? null : wayIn(service, stop.code, to)), [service, stop.code, to]);
  const guessKm = (bus?.at?.minutes ?? 0) / MIN_PER_KM;
  const view = useMemo(
    () => spotView(stop, me, { width, height }, top, coming, (coming && line && wayAlong(line, coming, guessKm)) ?? []),
    [stop, me, width, height, top, coming, line, guessKm],
  );
  const [start] = useState(view);

  // Takes in the rider and the bus once they are found, and follows as they move, unless the rider is looking around.
  const looking = useRef(false);
  const known = (!!me && inSingapore(me)) || !!coming;
  useEffect(() => {
    if (ready && known && !looking.current) camera.current?.easeTo({ ...view, duration: SPOT_MS });
  }, [ready, known, view]);
  useEffect(() => {
    if (!reset) return;
    looking.current = false;
    camera.current?.easeTo({ ...view, duration: SPOT_MS });
  }, [reset]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <View style={[styles.fill, { backgroundColor: colors.ground }]} pointerEvents={moves ? 'auto' : 'none'}>
      <Map
        style={styles.fill} mapStyle={style} attribution={false} logo={false} onDidFinishLoadingMap={onFinished}
        onRegionWillChange={(e) => {
          if (e.nativeEvent.userInteraction) looking.current = true;
        }}
      >
        <Camera ref={camera} initialViewState={start} />
        <Images images={MAP_ICONS[mode]} />
        <Streets look={look} alone={ready && !finished} />
        <GeoJSONSource id="spot" data={at}>
          <Layer id="spot-dot" type="circle" style={look.tripStart} />
        </GeoJSONSource>
        <GeoJSONSource id="me" data={here}>
          <Layer id="me-halo" type="circle" style={look.halo} />
          <Layer id="me-dot" type="circle" style={look.me} />
        </GeoJSONSource>
        <GeoJSONSource id="spot-pin" data={at}>
          <Layer id="pin" type="symbol" style={{ ...pin, ...drop }} />
        </GeoJSONSource>
        {bus ? <BusMark service={bus.service} at={coming} line={line} guessKm={guessKm} under="spot-dot" /> : null}
      </Map>
      <MapVeil ready={ready} colors={colors} top={top} />
      <MapCredit />
    </View>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1 } });
