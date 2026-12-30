import { Camera, GeoJSONSource, Layer, Map } from '@maplibre/maplibre-react-native';
import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { lightApp } from '../../lib/flavour';
import { boundsOf, linesGeoJSON, pointsGeoJSON } from '../../lib/mapData';
import { useMapLoaded } from '../../hooks/useMapLoaded';
import { useMapLook } from '../../hooks/useMapLook';
import type { TripResultData } from '../../hooks/questStore';
import { Stations, Streets } from '../quest/Network';
import { MapCredit } from '../ui/MapCredit';
import { MapVeil } from '../ui/MapVeil';

export type ResultMapProps = { ridden: TripResultData['ridden']; /** Covered by the clock, in points. */ top: number };

const EDGE = 44;

/** The trip just ridden, lit on the line map. A picture: it does not move. */
export default function ResultMap({ ridden, top }: ResultMapProps) {
  const { mode, colors, look, style } = useMapLook();
  const { ready, finished, onFinished } = useMapLoaded();
  const lines = useMemo(() => linesGeoJSON(ridden.map((r) => r.line)), [ridden]);
  const stops = useMemo(() => pointsGeoJSON(ridden.flatMap((r) => r.stops)), [ridden]);
  const end = useMemo(() => pointsGeoJSON(ridden.slice(-1).map((r) => r.line[r.line.length - 1])), [ridden]);
  const bounds = useMemo(() => boundsOf(ridden.flatMap((r) => r.line)), [ridden]);
  return (
    <View style={[styles.fill, { backgroundColor: colors.ground }]} pointerEvents="none">
      <Map key={mode} style={styles.fill} mapStyle={style} attribution={false} logo={false} onDidFinishLoadingMap={onFinished}>
        <Camera initialViewState={{ bounds, padding: { top: top + EDGE, right: EDGE, bottom: EDGE, left: EDGE } }} />
        <Streets look={look} alone={ready && !finished} />
        <Stations look={look} plain />
        <GeoJSONSource id="ridden-glow" data={stops}>
          <Layer id="glow" type="circle" style={look.bigGlow} />
        </GeoJSONSource>
        <GeoJSONSource id="ridden" data={lines}>
          <Layer id="ridden-edge" type="line" style={lightApp ? look.riddenEdge : look.litEdge} />
          <Layer id="ridden-line" type="line" style={lightApp ? look.ridden : look.lit} />
        </GeoJSONSource>
        <GeoJSONSource id="ridden-stops" data={stops}>
          <Layer id="ridden-stop" type="circle" style={look.litStop} />
        </GeoJSONSource>
        <GeoJSONSource id="end" data={end}>
          <Layer id="end-dot" type="circle" style={look.me} />
        </GeoJSONSource>
      </Map>
      <MapVeil ready={ready} colors={colors} />
      <MapCredit />
    </View>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1 } });
