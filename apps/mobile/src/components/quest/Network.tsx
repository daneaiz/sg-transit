import { GeoJSONSource, Layer } from '@maplibre/maplibre-react-native';
import { useMemo } from 'react';
import { stations, type Station } from '@transport/shared';
import { pointsGeoJSON } from '../../lib/mapData';
import type { LineLook } from '../../lib/mapLayers';
import { ALL_STATIONS, ALL_STOPS, STREETS } from '../../lib/network';

/**
 * Every street with a bus, and its stops. Goes on a map before what is to be drawn over it. `alone`: the map has no real
 * streets to show close up. `stopsUntil`: how far in its stops go, for a map that draws its own from there.
 */
export function Streets({ look, alone, stopsUntil }: { look: LineLook; alone: boolean; stopsUntil?: number }) {
  return (
    <>
      <GeoJSONSource id="streets" data={STREETS}>
        <Layer id="street" type="line" style={alone ? look.onlyStreet : look.street} />
      </GeoJSONSource>
      <GeoJSONSource id="all-stops" data={ALL_STOPS}>
        <Layer id="stop" type="circle" maxzoom={stopsUntil} style={look.stop} />
      </GeoJSONSource>
    </>
  );
}

const FADE = { duration: 250, delay: 0 };

const NONE: Station[] = [];

/** `plain`: with a single edge, for where a trip is drawn over them. `without`: those the map draws itself. */
export function Stations({ look, plain, without = NONE }: { look: LineLook; plain?: boolean; without?: Station[] }) {
  const shown = plain ? 0 : 1;
  const data = useMemo(
    () => (without.length === 0 ? ALL_STATIONS : pointsGeoJSON(stations.filter((s) => !without.some((w) => w.name === s.name)))),
    [without],
  );
  return (
    <GeoJSONSource id="stations" data={data}>
      <Layer
        id="station-ring"
        type="circle"
        style={{ ...look.stationRing, circleOpacity: shown, circleStrokeOpacity: shown, circleOpacityTransition: FADE, circleStrokeOpacityTransition: FADE }}
      />
      <Layer
        id="station"
        type="circle"
        style={{ ...(plain ? look.plainStation : look.station), circleRadiusTransition: FADE, circleStrokeWidthTransition: FADE }}
      />
    </GeoJSONSource>
  );
}
