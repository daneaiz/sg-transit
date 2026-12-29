import { GeoJSONSource, Images, Layer } from '@maplibre/maplibre-react-native';
import { useMemo } from 'react';
import type { MapColors, Station } from '@transport/shared';
import { MAP_ICONS } from '../../lib/mapIcons';
import { exploreLook, fading, signLook, type LineLook } from '../../lib/mapLayers';
import type { MapMode } from '../../lib/osmStyle';
import { exitDots, stationDots, stationNumbers } from '../../lib/stationMap';

const NOBODY: Set<string> = new Set();
/** As far out as the map names its other stations. */
const NAMES_FROM = 13;

/**
 * The stations of a trip, with their numbers and names in full as on the Explore map, over the trip's own lines and dots.
 * `onFoot`: with their exits, and the signs higher up to clear those. `far`: for the whole trip in view, only a quiet name.
 * Each way of drawing has layers of its own that fade, as where a name goes cannot.
 */
export function TripStations({ stations, onFoot, far, mode, colors, look }: {
  stations: Station[]; onFoot: boolean; far: boolean; mode: MapMode; colors: MapColors; look: LineLook;
}) {
  const data = useMemo(() => ({
    dots: stationDots(NOBODY, stations), numbers: stationNumbers(stations), exits: exitDots(stations.map((s) => s.name)),
  }), [stations]);
  const signs = useMemo(() => {
    const more = exploreLook(mode, colors, false);
    return { high: signLook(mode, colors, 'high'), above: signLook(mode, colors, 'above'), far: signLook(mode, colors, 'far'), exit: more.exit, exitsFrom: more.exitsFrom };
  }, [mode, colors]);
  const high = fading(far || !onFoot), above = fading(far || onFoot);
  return (
    <>
      <Images images={MAP_ICONS[mode]} />
      <GeoJSONSource id="trip-stations" data={data.dots}>
        <Layer id="trip-station-ring" type="circle" style={look.stationRing} />
        <Layer id="trip-station" type="circle" style={look.station} />
      </GeoJSONSource>
      {/* Over the station's dot, as some lie right at it. */}
      <GeoJSONSource id="trip-exits" data={data.exits}>
        <Layer id="trip-exit" type="symbol" minzoom={signs.exitsFrom} style={{ ...signs.exit, ...high }} />
      </GeoJSONSource>
      <GeoJSONSource id="trip-numbers" data={data.numbers}>
        <Layer id="trip-number-high" type="symbol" minzoom={NAMES_FROM} style={{ ...signs.high.number, ...high }} />
        <Layer id="trip-number" type="symbol" minzoom={NAMES_FROM} style={{ ...signs.above.number, ...above }} />
      </GeoJSONSource>
      <GeoJSONSource id="trip-names" data={data.dots}>
        <Layer id="trip-name-high" type="symbol" minzoom={NAMES_FROM} style={{ ...signs.high.name, ...high }} />
        <Layer id="trip-name" type="symbol" minzoom={NAMES_FROM} style={{ ...signs.above.name, ...above }} />
        <Layer id="trip-name-far" type="symbol" minzoom={NAMES_FROM} style={{ ...signs.far.name, ...fading(!far) }} />
      </GeoJSONSource>
    </>
  );
}
