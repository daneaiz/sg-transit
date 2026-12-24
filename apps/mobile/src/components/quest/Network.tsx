import { GeoJSONSource, Layer } from '@maplibre/maplibre-react-native';
import { LINE_LOOK } from '../../lib/mapLayers';
import { ALL_STATIONS, ALL_STOPS, STREETS } from '../../lib/network';

/** Every street with a bus, and its stops. Goes on a map before what is to be drawn over it. */
export function Streets() {
  return (
    <>
      <GeoJSONSource id="streets" data={STREETS}>
        <Layer id="street" type="line" style={LINE_LOOK.street} />
      </GeoJSONSource>
      <GeoJSONSource id="all-stops" data={ALL_STOPS}>
        <Layer id="stop" type="circle" style={LINE_LOOK.stop} />
      </GeoJSONSource>
    </>
  );
}

export function Stations() {
  return (
    <GeoJSONSource id="stations" data={ALL_STATIONS}>
      <Layer id="station" type="circle" style={LINE_LOOK.station} />
    </GeoJSONSource>
  );
}
