import { theme, type MapColors } from '@transport/shared';
import { lightApp } from './flavour';
import { EXITS_FROM, pushes, type ExitSize } from './exitPush';
import { quietInk, STREETS_FROM, STREETS_FULL, type MapMode } from './osmStyle';

// How the line map is drawn, shared by the maps that use it. Values are MapLibre style expressions.

type Stops = [zoom: number, value: number][];
const byZoom = (...stops: Stops) => ['interpolate', ['linear'], ['zoom'], ...stops.flat()] as unknown as number;

const round = { lineCap: 'round', lineJoin: 'round' } as const;
/** How strong the light around lit things is, and while a picked station has them step back. Low, as it adds up where they are close. */
const GLOW = lightApp ? { full: 0, faded: 0 } : { full: 0.4, faded: 0.15 };
// Lies on the ground, so it flattens as the map tilts.
const light = { circleColor: theme.accent, circleBlur: 1, circleOpacity: GLOW.full, circlePitchAlignment: 'map' } as const;

/** A station up close: a dot with an edge, and around it a ring with a gap between, which tells it from a bus stop. */
const inner = { circleRadius: byZoom([10.8, 0], [12, 4], [15, 6]), circleStrokeWidth: byZoom([10.8, 0], [12, 1.8], [15, 2]) };
/** The ring hides under the dot until there is room for both. */
const outer = {
  circleColor: '#ffffff', circleRadius: byZoom([10.8, 0], [12, 4], [12.6, 4.4], [13.4, 7.7], [15, 9.7]),
  circleStrokeWidth: byZoom([12.6, 0], [13.4, 1.7], [15, 2]),
};

export const lineLook = (m: MapColors) => ({
  /** Our bus lines, along their roads, until the real streets come in. */
  street: { lineColor: m.road, lineWidth: byZoom([10, 0.7], [12, 2.6], [14, 7]), lineOpacity: byZoom([STREETS_FROM, 1], [STREETS_FULL, 0]), ...round },
  /** The same, close up too, for when the real streets have not come. */
  onlyStreet: { lineColor: m.road, lineWidth: byZoom([10, 0.7], [12, 2.6], [14, 7]), lineOpacity: 1, ...round },
  stop: { circleColor: m.stop, circleRadius: byZoom([10, 0.4], [12, 1.3], [14, 3], [16, 5]) },
  /** Yellow with an ink edge: the part of the trip already ridden. Grey where nothing lights up. */
  litEdge: { lineColor: theme.map.edge, lineWidth: byZoom([10, 4], [12, 8], [15, 13]), ...round },
  lit: { lineColor: lightApp ? theme.map.stop : theme.accent, lineWidth: byZoom([10, 2.4], [12, 4.8], [15, 8.5]), ...round },
  /** A trip that is over, where nothing lights up: a plain line clear of the ground. */
  riddenEdge: { lineColor: m.ground, lineWidth: byZoom([10, 4.4], [12, 7.6], [15, 12]), ...round },
  ridden: { lineColor: m.ink, lineWidth: byZoom([10, 2.4], [12, 4.4], [15, 7]), ...round },
  litStop: {
    circleColor: '#ffffff', circleStrokeColor: m.edge,
    circleRadius: byZoom([10.8, 0], [12, 2.8], [15, 5]), circleStrokeWidth: byZoom([10.8, 0], [12, 1.8], [15, 3]),
  },
  /** The stops of the trip under way. Smaller from far out, where they are close together. */
  tripStop: {
    circleColor: '#ffffff', circleStrokeColor: m.edge, circleRadius: byZoom([11, 2.2], [14, 5]), circleStrokeWidth: byZoom([11, 1.4], [14, 3]),
  },
  /** Where a planned trip starts, as in its list of steps. */
  tripStart: { circleColor: '#ffffff', circleStrokeColor: m.edge, circleRadius: 6, circleStrokeWidth: 4 },
  /** Light around what is lit. Goes under its dots, and spills together where they are close. */
  glow: { ...light, circleRadius: byZoom([10, 5], [12, 13], [14, 22], [16, 32]) },
  /** The same for bigger things: stations, and stops on the thick line of a trip. */
  bigGlow: { ...light, circleRadius: byZoom([10, 9], [12, 22], [14, 32], [16, 44]) },
  /** A stop collected, on the home map. Its edge is softer than a station's, to tell them apart. */
  litDot: {
    circleColor: theme.accent, circleRadius: byZoom([10, 1.7], [12, 3.5], [14, 5.5], [16, 8]),
    circleStrokeColor: theme.accentDeep, circleStrokeWidth: byZoom([12, 0], [14, 1]),
  },
  /** Under `station` and `litStation`. */
  stationRing: { ...outer, circleStrokeColor: m.edge },
  station: { ...inner, circleColor: '#ffffff', circleStrokeColor: m.edge },
  litStation: { ...inner, circleColor: theme.accent, circleStrokeColor: m.edge },
  /** Without the ring, for where a trip is drawn over it. */
  plainStation: {
    circleColor: '#ffffff', circleStrokeColor: m.edge,
    circleRadius: byZoom([10.8, 0], [12, 4], [15, 8]), circleStrokeWidth: byZoom([10.8, 0], [12, 1.8], [15, 3]),
  },
  halo: { circleColor: theme.alert, circleOpacity: 0.25, circleRadius: byZoom([10, 12], [12, 24]) },
  me: { circleColor: theme.alert, circleRadius: 8, circleStrokeColor: '#ffffff', circleStrokeWidth: 3 },
} as const);

/** The arrow on the rider's dot, between the dot and its light. Turns with the map. */
export const FACING = {
  iconImage: 'facing', iconAllowOverlap: true, iconIgnorePlacement: true, iconRotationAlignment: 'map', iconPitchAlignment: 'map',
  iconOpacityTransition: { duration: 250, delay: 0 },
} as const;

/** What is left of the way of a bus to the stop. */
export const BUS_WAY = { lineColor: theme.coming, lineWidth: 5, ...round } as const;

export type LineLook = ReturnType<typeof lineLook>;

/** From here in, the Explore map names stations with their numbers. */
export const NUMBERS_FROM = 14.5;
/** From here in, it shows stops as dots to tap. */
export const STOPS_FROM = 14.3;
/** Until here, stops are drawn as on the home map. */
export const FAR_STOPS_UNTIL = 15;

const FADE = { duration: 250, delay: 0 };
const FADED = 0.45;
const BOLD = ['Noto Sans Bold'];
const STATION_NAME = 13;
const NUMBER = 12;
/** Points between the middles of two number plates. */
const PLATE_GAP = 41;
/** Points from the middle of a station up to its plates: close by, or clear of the exits around it. */
const PLATE_UP = { above: 25, high: 50 };
/** Points from the plates' middle up to the name over them, and from the station to the middle of the first plate beside it. */
const NAME_UP = 10.75;
const PLATE_ASIDE = 34;
const anyway = { iconAllowOverlap: true, textAllowOverlap: true } as const;
/** Picks one of a few values by a feature's `key`. */
const pick = (key: string, cases: [match: string | number, value: unknown][], other: unknown) =>
  ['match', ['get', key], ...cases.flat(), other] as unknown as any;

/** For a name or a plate that fades away, and back. */
export const fading = (gone: boolean) => ({
  iconOpacity: gone ? 0 : 1, textOpacity: gone ? 0 : 1, iconOpacityTransition: FADE, textOpacityTransition: FADE,
});

const badge = (size: number) => ({ textField: ['get', 'code'] as unknown as string, textFont: BOLD, textSize: size, ...anyway });

/** Moves a letter off the ones beside it: see exitPush. */
const exitOffset = (size: ExitSize, points: number) =>
  pick('push', pushes(size).map(({ key, x, y }) => [key, ['literal', [x / points, y / points]]]), ['literal', [0, 0]]);
const EXIT_LETTER = 11;
const PICKED_LETTER = 15;

/**
 * A station's name and number plates. above: the plates over the station and the name over those. high: the same further up,
 * where exits are shown. beside: the plates to the right, or the left, and the name right above the station, where plates above would
 * cover the stops close by. far: a name that does not stand out, for a map without the plates.
 */
export function signLook(mode: MapMode, m: MapColors, place: 'above' | 'high' | 'beside' | 'far') {
  const over = place === 'above' || place === 'high';
  const up = over ? PLATE_UP[place] : 0;
  const plates = (points: number) => (over
    // Half a plate to the side per slot: -1 and 1 for two plates, -2, 0 and 2 for three.
    ? pick('slot', [-3, -2, -1, 1, 2, 3].map((s) => [s, ['literal', [(s * PLATE_GAP) / 2 / points, -up / points]]]), ['literal', [0, -up / points]])
    : pick('nth', [-4, -3, -2, -1, 1, 2, 3].map((n) => [n, ['literal', [(n < 0 ? (n + 1) * PLATE_GAP - PLATE_ASIDE : n * PLATE_GAP + PLATE_ASIDE) / points, 0]]]), ['literal', [PLATE_ASIDE / points, 0]]));
  return {
    name: {
      textField: ['get', 'name'] as unknown as string, textFont: BOLD, textSize: STATION_NAME, textAnchor: 'bottom' as const,
      // Above the plates, or the station where it has none.
      textOffset: (over ? ['case', ['get', 'numbered'], ['literal', [0, -(up + NAME_UP) / STATION_NAME]], ['literal', [0, -1]]] : [0, -1]) as any,
      textColor: place === 'far' ? quietInk(mode) : m.ink, textHaloColor: m.ground, textHaloWidth: 1.8, ...anyway,
    },
    number: {
      ...badge(NUMBER), textColor: ['get', 'ink'] as unknown as string, iconImage: ['concat', 'plate-', ['get', 'line'], `-${mode}`] as unknown as string,
      iconOffset: plates(1), textOffset: plates(NUMBER), textPadding: 6,
    },
  };
}

/** What the Explore map adds. `faded`: a station is picked, so all but its exits step back. */
export function exploreLook(mode: MapMode, m: MapColors, faded: boolean) {
  const strength = faded ? FADED : 1;
  const dimmed = {
    circleOpacity: strength, circleStrokeOpacity: strength, circleOpacityTransition: FADE, circleStrokeOpacityTransition: FADE,
  };
  const lit = ['case', ['get', 'lit'], theme.accent, '#ffffff'] as unknown as string;
  return {
    glow: { circleOpacity: faded ? GLOW.faded : GLOW.full, circleOpacityTransition: FADE },
    dimmed,
    stop: {
      circleColor: lit, circleStrokeColor: m.edge,
      circleRadius: byZoom([STOPS_FROM, 0], [15, 5], [16, 7]), circleStrokeWidth: byZoom([STOPS_FROM, 0], [15, 2.2], [16, 3]), ...dimmed,
    },
    station: { ...inner, circleColor: lit, circleStrokeColor: m.edge },
    /** In the colour of its exits. */
    pickedRing: { circleColor: '#ffffff', circleRadius: 11.4, circleStrokeColor: m.edge, circleStrokeWidth: 2.2 },
    pickedStation: { circleColor: lightApp ? m.ink : theme.accent, circleRadius: 7.4, circleStrokeColor: m.edge, circleStrokeWidth: 2.3 },
    /** Its stem ends in the middle of the stop, which shows around it. */
    pin: { iconImage: `pin-${mode}`, iconAnchor: 'bottom' as const, iconOffset: [0, 3] as [number, number], iconAllowOverlap: true, iconIgnorePlacement: true },
    exit: {
      ...badge(EXIT_LETTER), iconImage: `exit-${mode}`, iconOffset: exitOffset('small', 1), textOffset: exitOffset('small', EXIT_LETTER),
      textColor: mode === 'dark' ? '#0f1928' : '#ffffff',
      iconOpacity: strength, textOpacity: strength, iconOpacityTransition: FADE, textOpacityTransition: FADE,
    },
    pickedExit: {
      ...badge(PICKED_LETTER), iconImage: `picked-exit-${mode}`, iconOffset: exitOffset('picked', 1), textOffset: exitOffset('picked', PICKED_LETTER),
      textColor: lightApp && mode === 'light' ? '#ffffff' : theme.map.ink,
    },
    ...signLook(mode, m, 'above'),
    exitsFrom: EXITS_FROM,
  };
}
