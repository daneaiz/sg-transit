import { stationExits, stations, type Point, type StationExit } from '@transport/shared';

// Exits can be closer together than their letters are wide. So each letter that would cover another, or lie under the ring of a station, is drawn a little to the side of
// its exit. By the same few points however far in the map is: nothing jumps while zooming, and the further in, the less it is off.

/** From here in, maps show the station exits. */
export const EXITS_FROM = 15.3;
const M_PER_DEGREE = 111_320;
/** Degrees to points, with the map as far out as it shows the exits. */
const POINTS = (M_PER_DEGREE * 2 ** EXITS_FROM) / 78271.5;
/** How far apart the middles of two letters must be, in points: their squares are 18 and 28 wide. */
export const APART = { small: 20, picked: 30 };
/** And from the middle of a station, for the small ones, which go under its ring: enough for the letter itself to show. */
const CLEAR = 17;
export type ExitSize = keyof typeof APART;
const ROUNDS = 300;

type Push = { x: number; y: number };

/** How far to the right and down to draw each exit, in points, so that none covers another or a ring, which stays where it is. */
export function pushApart(exits: Point[], apart: number, rings: Point[] = [], clear = 0): Push[] {
  const first = [...exits, ...rings].map((e) => ({ x: e.lng * POINTS, y: -e.lat * POINTS }));
  const now = first.map((p) => ({ ...p }));
  // Only those near enough to meet.
  const pairs = first.slice(0, exits.length).flatMap((a, i) => first.slice(i + 1).flatMap((b, k) => {
    const ring = i + 1 + k >= exits.length;
    const x = b.x - a.x, y = b.y - a.y;
    return Math.max(Math.abs(x), Math.abs(y)) < 4 * apart ? [{ a: i, b: i + 1 + k, ring, far: ring ? clear : apart, axis: Math.abs(x) >= Math.abs(y) ? 'x' as const : 'y' as const, way: (Math.abs(x) >= Math.abs(y) ? x : y) < 0 ? -1 : 1 }] : [];
  }));
  for (let round = 0, moved = true; moved && round < ROUNDS; round++) {
    moved = false;
    for (const { a, b, ring, far, axis, way } of pairs) {
      const [p, q] = [now[a], now[b]];
      if (Math.max(Math.abs(q.x - p.x), Math.abs(q.y - p.y)) >= far - 0.01) continue;
      // Along the way they already lie from each other, so they part further as the map moves in.
      const short = (far - way * (q[axis] - p[axis])) / (ring ? 1 : 2);
      p[axis] -= way * short;
      if (!ring) q[axis] += way * short;
      moved = true;
    }
  }
  return now.slice(0, exits.length).map((p, i) => ({ x: Math.round(p.x - first[i].x) || 0, y: Math.round(p.y - first[i].y) || 0 }));
}

const key = (p: Push) => `${p.x},${p.y}`;
const all = Object.entries(stationExits).flatMap(([station, exits]) => exits.map((exit) => ({ station, exit })));
const small = pushApart(all.map((e) => e.exit), APART.small, stations, CLEAR);
const keys: Record<ExitSize, Map<StationExit, string>> = {
  small: new Map(all.map((e, i) => [e.exit, key(small[i])])),
  // Only one station at a time has these.
  picked: new Map(Object.values(stationExits).flatMap((exits) => {
    const pushes = pushApart(exits, APART.picked);
    return exits.map((e, i) => [e, key(pushes[i])] as const);
  })),
};

/** What exitOffset knows the push of an exit by. */
export const pushOf = (exit: StationExit, size: ExitSize): string => keys[size].get(exit) ?? '0,0';

/** Every push there is, for a look to choose from. */
export const pushes = (size: ExitSize): { key: string; x: number; y: number }[] =>
  [...new Set(keys[size].values())].filter((k) => k !== '0,0').map((k) => {
    const [x, y] = k.split(',').map(Number);
    return { key: k, x, y };
  });
