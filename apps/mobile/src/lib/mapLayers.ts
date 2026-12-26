import { theme, type MapColors } from '@transport/shared';
import { STREETS_FROM, STREETS_FULL } from './osmStyle';

// How the line map is drawn, shared by the maps that use it. Values are MapLibre style expressions.

type Stops = [zoom: number, value: number][];
const byZoom = (...stops: Stops) => ['interpolate', ['linear'], ['zoom'], ...stops.flat()] as unknown as number;

const round = { lineCap: 'round', lineJoin: 'round' } as const;
// Lies on the ground, so it flattens as the map tilts.
const light = { circleColor: theme.accent, circleBlur: 1, circleOpacity: 0.75, circlePitchAlignment: 'map' } as const;

export const lineLook = (m: MapColors) => ({
  /** Our bus lines, straight from stop to stop, until the real streets come in. */
  street: { lineColor: m.road, lineWidth: byZoom([10, 0.7], [12, 2.6], [14, 7]), lineOpacity: byZoom([STREETS_FROM, 1], [STREETS_FULL, 0]), ...round },
  /** The same, close up too, for when the real streets have not come. */
  onlyStreet: { lineColor: m.road, lineWidth: byZoom([10, 0.7], [12, 2.6], [14, 7]), lineOpacity: 1, ...round },
  stop: { circleColor: m.stop, circleRadius: byZoom([10, 0.4], [12, 1.3], [14, 3], [16, 5]) },
  /** Yellow with an ink edge: the trip ridden. */
  litEdge: { lineColor: theme.map.edge, lineWidth: byZoom([10, 4], [12, 8], [15, 13]), ...round },
  lit: { lineColor: theme.accent, lineWidth: byZoom([10, 2.4], [12, 4.8], [15, 8.5]), ...round },
  litStop: {
    circleColor: '#ffffff', circleStrokeColor: m.edge,
    circleRadius: byZoom([10.8, 0], [12, 2.8], [15, 5]), circleStrokeWidth: byZoom([10.8, 0], [12, 1.8], [15, 3]),
  },
  /** The stops of the trip under way. Smaller from far out, where they are close together. */
  tripStop: {
    circleColor: '#ffffff', circleStrokeColor: m.edge, circleRadius: byZoom([11, 2.2], [14, 5]), circleStrokeWidth: byZoom([11, 1.4], [14, 3]),
  },
  /** Light around what is lit. Goes under its dots, and spills together where they are close. */
  glow: { ...light, circleRadius: byZoom([10, 5], [12, 13], [14, 22], [16, 32]) },
  /** The same for bigger things: stations, and stops on the thick line of a trip. */
  bigGlow: { ...light, circleRadius: byZoom([10, 9], [12, 22], [14, 32], [16, 44]) },
  /** A stop collected, on the home map. Its edge is softer than a station's, to tell them apart. */
  litDot: {
    circleColor: theme.accent, circleRadius: byZoom([10, 1.7], [12, 3.5], [14, 5.5], [16, 8]),
    circleStrokeColor: theme.accentDeep, circleStrokeWidth: byZoom([12, 0], [14, 1]),
  },
  station: {
    circleColor: '#ffffff', circleStrokeColor: m.edge,
    circleRadius: byZoom([10.8, 0], [12, 4], [15, 8]), circleStrokeWidth: byZoom([10.8, 0], [12, 1.8], [15, 3]),
  },
  litStation: {
    circleColor: theme.accent, circleStrokeColor: m.edge,
    circleRadius: byZoom([10.8, 0], [12, 4], [15, 8]), circleStrokeWidth: byZoom([10.8, 0], [12, 1.8], [15, 3]),
  },
  halo: { circleColor: theme.alert, circleOpacity: 0.25, circleRadius: byZoom([10, 12], [12, 24]) },
  me: { circleColor: theme.alert, circleRadius: 8, circleStrokeColor: '#ffffff', circleStrokeWidth: 3 },
} as const);

export type LineLook = ReturnType<typeof lineLook>;
/** For the bus stop map, light in both modes. */
export const LINE_LOOK = lineLook(theme.map);
