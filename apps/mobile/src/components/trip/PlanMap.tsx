import { Camera, GeoJSONSource, Layer, Map, Marker } from '@maplibre/maplibre-react-native';
import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import type { TripPlan } from '@transport/shared';
import { useMapLoaded } from '../../hooks/useMapLoaded';
import { useMapLook } from '../../hooks/useMapLook';
import { pointsGeoJSON } from '../../lib/mapData';
import { fitCamera, tripBounds, tripEnds, tripLinesGeoJSON, tripStopsGeoJSON } from '../../lib/rideView';
import { GateMark } from '../GateMark';
import { Streets } from '../quest/Network';
import { MapCredit } from '../ui/MapCredit';
import { MapVeil } from '../ui/MapVeil';

export type PlanMapProps = { plan: TripPlan; width: number; height: number; /** Covered by the clock and the way back, in points. */ top: number };

const EDGE = { side: 36, top: 14, bottom: 34 };

/** The whole of a trip not started yet, in the colours of its steps. Other stations are left out. A picture: it does not move. */
export default function PlanMap({ plan, width, height, top }: PlanMapProps) {
  const { mode, colors, look, style } = useMapLook();
  const { ready, finished, onFinished } = useMapLoaded();
  const lines = useMemo(() => tripLinesGeoJSON(plan, colors), [plan, colors]);
  const stops = useMemo(() => tripStopsGeoJSON(plan), [plan]);
  const [start, end] = useMemo(() => tripEnds(plan).map((at) => pointsGeoJSON(at ? [at] : [])), [plan]);
  const view = useMemo(() => {
    const padding = { top: top + EDGE.top, right: EDGE.side, bottom: EDGE.bottom, left: EDGE.side };
    return { ...fitCamera(tripBounds(plan), width - EDGE.side * 2, height - padding.top - padding.bottom), padding };
  }, [plan, width, height, top]);
  return (
    <View
      accessible accessibilityRole="image" accessibilityLabel="Map of the whole trip"
      style={[styles.fill, { backgroundColor: colors.ground }]} pointerEvents="none"
    >
      <Map key={mode} style={styles.fill} mapStyle={style} attribution={false} logo={false} onDidFinishLoadingMap={onFinished}>
        <Camera initialViewState={view} />
        <Streets look={look} alone={ready && !finished} />
        <GeoJSONSource id="plan-lines" data={lines}>
          <Layer
            id="plan-ride" type="line" filter={['!=', ['get', 'kind'], 'walk']}
            style={{ lineColor: ['get', 'color'], lineWidth: 6, lineCap: 'round', lineJoin: 'round' }}
          />
          <Layer
            id="plan-walk" type="line" filter={['==', ['get', 'kind'], 'walk']}
            style={{ lineColor: ['get', 'color'], lineWidth: 4, lineDasharray: [0.1, 1.8], lineCap: 'round' }}
          />
        </GeoJSONSource>
        <GeoJSONSource id="plan-stops" data={stops}>
          <Layer id="plan-stop" type="circle" style={look.tripStop} />
        </GeoJSONSource>
        <GeoJSONSource id="plan-start" data={start}>
          <Layer id="plan-start-dot" type="circle" style={look.tripStart} />
        </GeoJSONSource>
        <GeoJSONSource id="plan-end" data={end}>
          <Layer id="plan-end-dot" type="circle" style={look.me} />
        </GeoJSONSource>
        {plan.legs.map((l, i) => (l.gate ? (
          <Marker key={i} id={`plan-gate-${i}`} lngLat={[l.gate.lng, l.gate.lat]} anchor="center"><GateMark /></Marker>
        ) : null))}
      </Map>
      <MapVeil ready={ready} colors={colors} top={top} />
      <MapCredit />
    </View>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1 } });
