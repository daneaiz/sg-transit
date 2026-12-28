import { Camera, GeoJSONSource, Images, Layer, Map } from '@maplibre/maplibre-react-native';
import type { CameraRef, ViewStateChangeEvent } from '@maplibre/maplibre-react-native';
import { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View, type NativeSyntheticEvent } from 'react-native';
import { inSingapore, MIN_PER_KM, wayAlong, wayIn, type BusStop, type Point } from '@transport/shared';
import { useMapLoaded } from '../hooks/useMapLoaded';
import { useMapLook } from '../hooks/useMapLook';
import { usePinDrop } from '../hooks/usePinDrop';
import { pointsGeoJSON } from '../lib/mapData';
import { MAP_ICONS } from '../lib/mapIcons';
import { exploreLook } from '../lib/mapLayers';
import { CHASE_MS, FOLLOW_MS, SCREEN_MS, SPOT_MS } from '../lib/motion';
import { osmStyle } from '../lib/osmStyle';
import { spotView } from '../lib/spotView';
import type { Left } from '../hooks/useLeftBus';
import type { BusPlace } from '../lib/stopView';
import { BusMark, LeftMark } from './BusMark';
import { MeMark } from './MeMark';
import { Streets } from './quest/Network';
import { MapCredit } from './ui/MapCredit';
import { MapRuler, type MapRulerRef } from './ui/MapRuler';
import { MapVeil } from './ui/MapVeil';
import { NorthButton, type NorthRef } from './ui/NorthButton';

/** Close enough to see which street the bus is on, and the next few. */
const CHASE_ZOOM = 16;

export type SpotMapProps = {
  stop: BusStop;
  me: Point | null;
  /** The bus the rider is waiting for, and where it is: null when not known. to: the stop its route ends at, when that is known. */
  bus?: {
    service: string; at: BusPlace | null; to?: string;
    /** Changes when a bus has left and `at` is about the one after it. */
    turn: number;
    /** The one that just left. */
    left: Left | null;
  };
  width: number;
  height: number;
  /** Covered by the clock and the way back, in points. */
  top?: number;
  /** Covered at the bottom, in points. */
  foot?: number;
  /** Can be moved around, its buses can be tapped, and has a ruler and a way back to north up, which leaves room above it for one button. Otherwise it is a picture. */
  moves?: boolean;
  /** Change this value to see the stop and the rider again, after moving around. */
  reset?: number;
};

/** Where one stop is, under a pin, where the rider is, the bus on its way there, with the line it will take, and the one that just left. */
export default function SpotMap(props: SpotMapProps) {
  const map = useMapLook();
  return <Board key={map.mode} {...props} map={map} />;
}

function Board({ stop, me, bus, width, height, top = 0, foot = 0, moves = false, reset = 0, map }: SpotMapProps & { map: ReturnType<typeof useMapLook> }) {
  const { mode, colors, look } = map;
  const camera = useRef<CameraRef>(null);
  const { ready, finished, onFinished } = useMapLoaded();
  const style = useMemo(() => osmStyle(mode, { buildings: true }), [mode]);
  const pin = useMemo(() => exploreLook(mode, colors, false).pin, [mode, colors]);
  const drop = usePinDrop(stop.code, ready, SCREEN_MS);
  const at = useMemo(() => pointsGeoJSON([stop]), [stop]);
  const [lat, lng] = [bus?.at?.lat, bus?.at?.lng];
  const coming = useMemo(() => (lat === undefined || lng === undefined ? null : { lat, lng }), [lat, lng]);
  const [service, to] = [bus?.service, bus?.to];
  const line = useMemo(() => (service === undefined ? null : wayIn(service, stop.code, to)), [service, stop.code, to]);
  const left = bus?.left?.at ?? null;
  // Tapped, the bus to come is followed close in, until it is tapped again, gone, or the rider looks around. By its turn.
  const [chased, setChased] = useState<number | null>(null);
  const chasing = chased !== null && chased === bus?.turn && coming !== null;
  if (chased !== null && !chasing) setChased(null);
  const spot = useRef<Point | null>(null);
  // Tapped, the bus that left says when. By its id.
  const [asked, setAsked] = useState<number | null>(null);
  const saying = left !== null && asked === bus?.left?.id;
  const guessKm = (bus?.at?.minutes ?? 0) / MIN_PER_KM;
  const view = useMemo(
    () => {
      const { padding, ...look } = spotView(stop, me, { width, height: height - foot }, top, coming, [...((coming && line && wayAlong(line, coming, guessKm)) ?? []), ...(left ? [left] : [])], saying ? left : null);
      return { ...look, padding: { ...padding, bottom: padding.bottom + foot } };
    },
    [stop, me, width, height, top, foot, coming, line, guessKm, left, saying],
  );
  const [start] = useState(view);
  const ruler = useRef<MapRulerRef>(null);
  const north = useRef<NorthRef>(null);
  const measure = moves ? (e: NativeSyntheticEvent<ViewStateChangeEvent>) => {
    const { zoom, center } = e.nativeEvent;
    ruler.current?.see({ zoom, lat: center[1] });
    north.current?.see(e);
  } : undefined;

  // Takes in the rider and the bus once they are found, and follows as they move, unless the rider is looking around.
  const looking = useRef(false);
  const known = (!!me && inSingapore(me)) || !!coming || !!left;
  const following = useRef(false);
  const found = coming !== null || left !== null;
  useEffect(() => {
    following.current = false;
  }, [found, saying]);
  useEffect(() => {
    if (!ready || !known || chasing || looking.current) return;
    camera.current?.easeTo({ ...view, duration: following.current ? FOLLOW_MS : SPOT_MS });
    following.current = found;
  }, [ready, known, view, found, chasing]);
  useEffect(() => {
    if (!chasing) return;
    let last: Point | null = null;
    const go = (duration: number, how: { zoom?: number; easing: 'ease' | 'linear' }) => {
      const at = spot.current;
      if (!at || at === last) return;
      last = at;
      camera.current?.easeTo({ center: [at.lng, at.lat], duration, ...how });
    };
    go(SPOT_MS, { zoom: CHASE_ZOOM, easing: 'ease' });
    let id = setTimeout(function next() {
      go(CHASE_MS, { easing: 'linear' });
      id = setTimeout(next, CHASE_MS);
    }, SPOT_MS + 100); // Not before it is all the way in.
    return () => {
      clearTimeout(id);
      following.current = false;
    };
  }, [chasing]);
  useEffect(() => {
    if (!reset) return;
    looking.current = false;
    setChased(null);
    camera.current?.easeTo({ ...view, duration: SPOT_MS });
  }, [reset]); // eslint-disable-line react-hooks/exhaustive-deps

  const tapped = useRef(0);
  const chase = () => {
    tapped.current = Date.now();
    looking.current = false;
    setChased(chasing ? null : bus?.turn ?? null);
  };
  const ask = () => {
    tapped.current = Date.now();
    setAsked(saying ? null : bus?.left?.id ?? null);
  };

  return (
    <View style={[styles.fill, { backgroundColor: colors.ground }]} pointerEvents={moves ? 'auto' : 'none'}>
      <Map
        style={styles.fill} mapStyle={style} attribution={false} logo={false} onDidFinishLoadingMap={onFinished}
        onRegionWillChange={(e) => {
          if (!e.nativeEvent.userInteraction) return;
          looking.current = true;
          setChased(null);
        }}
        onPress={() => {
          // A tap on a bus can also reach the map.
          if (Date.now() - tapped.current > 300) setAsked(null);
        }}
        onRegionIsChanging={measure} onRegionDidChange={measure}
      >
        <Camera ref={camera} initialViewState={start} />
        <Images images={MAP_ICONS[mode]} />
        <Streets look={look} alone={ready && !finished} />
        <GeoJSONSource id="spot" data={at}>
          <Layer id="spot-dot" type="circle" style={look.tripStart} />
        </GeoJSONSource>
        <MeMark at={me} look={look} />
        <GeoJSONSource id="spot-pin" data={at}>
          <Layer id="pin" type="symbol" style={{ ...pin, ...drop }} />
        </GeoJSONSource>
        {bus?.left ? <LeftMark service={bus.service} {...bus.left} saying={saying} tap={moves ? { says: 'Tells when it left', go: ask } : undefined} /> : null}
        {bus ? <BusMark turn={bus.turn} service={bus.service} at={coming} eta={bus.at?.eta ?? 0} line={line} guessKm={guessKm} under="spot-dot" spot={spot} tap={moves ? { says: chasing ? 'Shows the whole way again' : 'Follows it close in', go: chase } : undefined} /> : null}
      </Map>
      <MapVeil ready={ready} colors={colors} top={top} />
      <MapCredit bottom={foot + 8} />
      {moves ? <NorthButton ref={north} camera={camera} style={styles.north} /> : null}
      {moves ? <MapRuler ref={ruler} bottom={foot + 8} start={{ zoom: start.zoom, lat: start.center[1] }} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  north: { position: 'absolute', top: 70, right: 16 },
});
