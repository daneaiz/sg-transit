import { stationExits, stations, type StationExit } from '@transport/shared';
import { APART, EXITS_FROM, pushApart, pushes, pushOf, type ExitSize } from './exitPush';

const all = Object.values(stationExits).flat();
const SQUARE = { small: 18, picked: 28 };

/** From the middle of a station to the outside of its ring, and of a letter to its side. */
const RING = 11.5, LETTER = 4;

/** Pairs of letters that cover each other, or small ones hidden by a station, with the map at this zoom. */
function covered(exits: StationExit[], size: ExitSize, zoom: number): string[] {
  const points = (111_320 * 2 ** zoom) / 78271.5;
  const drawn = exits.map((e) => {
    const [x, y] = pushOf(e, size).split(',').map(Number);
    return { code: e.code, x: e.lng * points + x, y: -e.lat * points + y };
  });
  const rings = stations.map((s) => ({ name: s.name, x: s.lng * points, y: -s.lat * points }));
  const on = size === 'picked' ? [] : drawn.flatMap((a) => rings.filter((r) => Math.max(Math.abs(a.x - r.x), Math.abs(a.y - r.y)) < RING + LETTER).map((r) => `${a.code} on ${r.name}`));
  return drawn.flatMap((a, i) => drawn.slice(i + 1)
    .filter((b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y)) < SQUARE[size]).map((b) => `${a.code}${b.code}`)).concat(on);
}

it.each([EXITS_FROM, 15.7, 16, 16.5, 17, 18, 19])('keeps the letters of all exits apart at zoom %p', (zoom) => {
  expect(covered(all, 'small', zoom)).toEqual([]);
  for (const [name, exits] of Object.entries(stationExits)) expect([name, covered(exits, 'picked', zoom)]).toEqual([name, []]);
});

it('keeps each letter by its exit', () => {
  const furthest = (size: ExitSize) => Math.max(...pushes(size).map((p) => Math.hypot(p.x, p.y)));
  // About its own width at most.
  expect(furthest('small')).toBeLessThanOrEqual(SQUARE.small + 2);
  expect(furthest('picked')).toBeLessThan(SQUARE.picked);
});

it('leaves alone an exit with none beside it', () => {
  expect(pushApart([{ lat: 1.3, lng: 103.8 }, { lat: 1.302, lng: 103.8 }], APART.small)).toEqual([{ x: 0, y: 0 }, { x: 0, y: 0 }]);
});
