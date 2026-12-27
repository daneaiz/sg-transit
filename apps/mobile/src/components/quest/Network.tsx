import { GeoJSONSource, Layer } from '@maplibre/maplibre-react-native';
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

/** `plain`: with a single edge, for where a trip is drawn over them. */
export function Stations({ look, plain }: { look: LineLook; plain?: boolean }) {
  const shown = plain ? 0 : 1;
  return (
    <GeoJSONSource id="stations" data={ALL_STATIONS}>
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
