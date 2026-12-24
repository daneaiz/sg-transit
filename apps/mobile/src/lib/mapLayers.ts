import { theme } from '@transport/shared';

// How the line map is drawn, shared by the maps that use it. Values are MapLibre style expressions.

type Stops = [zoom: number, value: number][];
const byZoom = (...stops: Stops) => ['interpolate', ['linear'], ['zoom'], ...stops.flat()] as unknown as number;

const m = theme.map;
const round = { lineCap: 'round', lineJoin: 'round' } as const;

export const LINE_LOOK = {
  street: { lineColor: m.road, lineWidth: byZoom([10, 0.7], [12, 2.6], [14, 7]), lineOpacity: byZoom([13.5, 1], [15, 0]), ...round },
  stop: { circleColor: m.stop, circleRadius: byZoom([10, 0.4], [12, 1.3], [14, 3], [16, 5]) },
  /** Yellow with an ink edge: the trip ridden. */
  litEdge: { lineColor: m.ink, lineWidth: byZoom([10, 4], [12, 8], [15, 13]), ...round },
  lit: { lineColor: theme.accent, lineWidth: byZoom([10, 2.4], [12, 4.8], [15, 8.5]), ...round },
  litStop: {
    circleColor: '#ffffff', circleStrokeColor: m.ink,
    circleRadius: byZoom([10.8, 0], [12, 2.8], [15, 5]), circleStrokeWidth: byZoom([10.8, 0], [12, 1.8], [15, 3]),
  },
  /** A stop collected, on the home map. */
  litDot: { circleColor: theme.accent, circleRadius: byZoom([10, 1.7], [12, 3.5], [14, 5.5], [16, 8]) },
  station: {
    circleColor: '#ffffff', circleStrokeColor: m.ink,
    circleRadius: byZoom([10.8, 0], [12, 4], [15, 8]), circleStrokeWidth: byZoom([10.8, 0], [12, 1.8], [15, 3]),
  },
  halo: { circleColor: theme.alert, circleOpacity: 0.25, circleRadius: byZoom([10, 12], [12, 24]) },
  me: { circleColor: theme.alert, circleRadius: 8, circleStrokeColor: '#ffffff', circleStrokeWidth: 3 },
} as const;

export const LIT_STATION = { ...LINE_LOOK.station, circleColor: theme.accent };
