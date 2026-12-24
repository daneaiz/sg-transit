import { Camera, GeoJSONSource, Layer, Map } from '@maplibre/maplibre-react-native';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { theme } from '@transport/shared';
import { boundsOf, lineMapStyle, linesGeoJSON, pointsGeoJSON } from '../../lib/mapData';
import { LINE_LOOK } from '../../lib/mapLayers';
import type { TripResultData } from '../../hooks/questStore';
import { Stations, Streets } from '../quest/Network';
import { MapCredit } from '../ui/MapCredit';
import { MapVeil } from '../ui/MapVeil';

export type ResultMapProps = { ridden: TripResultData['ridden']; /** Covered by the clock, in points. */ top: number };

const mapStyle = lineMapStyle();
const EDGE = 44;

/** The trip just ridden, lit on the line map. A picture: it does not move. */
export default function ResultMap({ ridden, top }: ResultMapProps) {
  const [loaded, setLoaded] = useState(false);
  const lines = useMemo(() => linesGeoJSON(ridden.map((r) => r.line)), [ridden]);
  const stops = useMemo(() => pointsGeoJSON(ridden.flatMap((r) => r.stops)), [ridden]);
  const end = useMemo(() => pointsGeoJSON(ridden.slice(-1).map((r) => r.line[r.line.length - 1])), [ridden]);
  const bounds = useMemo(() => boundsOf(ridden.flatMap((r) => r.line)), [ridden]);
  return (
    <View style={styles.fill} pointerEvents="none">
      <Map style={styles.fill} mapStyle={mapStyle} attribution logo={false} onDidFinishLoadingMap={() => setLoaded(true)}>
        <Camera initialViewState={{ bounds, padding: { top: top + EDGE, right: EDGE, bottom: EDGE, left: EDGE } }} />
        <Streets />
        <Stations />
        <GeoJSONSource id="ridden" data={lines}>
          <Layer id="ridden-edge" type="line" style={LINE_LOOK.litEdge} />
          <Layer id="ridden-line" type="line" style={LINE_LOOK.lit} />
        </GeoJSONSource>
        <GeoJSONSource id="ridden-stops" data={stops}>
          <Layer id="ridden-stop" type="circle" style={LINE_LOOK.litStop} />
        </GeoJSONSource>
        <GeoJSONSource id="end" data={end}>
          <Layer id="end-dot" type="circle" style={LINE_LOOK.me} />
        </GeoJSONSource>
      </Map>
      <MapVeil loaded={loaded} />
      <MapCredit />
    </View>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1, backgroundColor: theme.map.ground } });
