import { GeoJSONSource, Layer } from '@maplibre/maplibre-react-native';
import type { LineLook } from '../../lib/mapLayers';
import { ALL_STATIONS, ALL_STOPS, STREETS } from '../../lib/network';

/**
 * Every street with a bus, and its stops. Goes on a map before what is to be drawn over it. `alone`: the map has no real
 * streets to show close up.
 */
export function Streets({ look, alone }: { look: LineLook; alone: boolean }) {
  return (
    <>
      <GeoJSONSource id="streets" data={STREETS}>
        <Layer id="street" type="line" style={alone ? look.onlyStreet : look.street} />
      </GeoJSONSource>
      <GeoJSONSource id="all-stops" data={ALL_STOPS}>
        <Layer id="stop" type="circle" style={look.stop} />
      </GeoJSONSource>
    </>
  );
}

export function Stations({ look }: { look: LineLook }) {
  return (
    <GeoJSONSource id="stations" data={ALL_STATIONS}>
      <Layer id="station" type="circle" style={look.station} />
    </GeoJSONSource>
  );
}
