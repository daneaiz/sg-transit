import { pathsInTile, tilesBetween, TILE_ZOOM, wayOnFoot, type Path, type Point, type StreetWalk, type Tile } from '@transport/shared';
import { OSM_TILES } from './osmStyle';

/** Not worth keeping a trip waiting for longer. */
const WAIT_MS = 4000;
/** About as many as a home and a place of work need. */
const KEPT = 8;

/** Answers that are kept, the last asked for the longest, and not when they fail. */
function keeping<T>(most: number, ask: (key: string) => Promise<T>) {
  const kept = new Map<string, Promise<T>>();
  return (key: string): Promise<T> => {
    const answer = kept.get(key) ?? ask(key);
    kept.delete(key);
    kept.set(key, answer);
    if (kept.size > most) kept.delete(kept.keys().next().value!);
    answer.catch(() => {
      if (kept.get(key) === answer) kept.delete(key);
    });
    return answer;
  };
}

async function get(url: string): Promise<Response> {
  const res = await fetch(url, { signal: AbortSignal.timeout(WAIT_MS) });
  if (!res.ok) throw new Error(`The map answered ${res.status}.`);
  return res;
}

/** Where the tiles are: it changes with each new edition of the map. */
const address = keeping(1, async (url) => ((await (await get(url)).json()) as { tiles: string[] }).tiles[0]);

const paths = keeping(KEPT, async (key): Promise<Path[]> => {
  const [x, y] = key.split('/').map(Number);
  const url = (await address(OSM_TILES)).replace('{z}', String(TILE_ZOOM)).replace('{x}', String(x)).replace('{y}', String(y));
  return pathsInTile(new Uint8Array(await (await get(url)).arrayBuffer()), { x, y });
});

// Many plans share a walk.
const ways = keeping(KEPT * 4, async (key): Promise<StreetWalk | null> => {
  const [lat, lng, toLat, toLng] = key.split(',').map(Number);
  const from = { lat, lng }, to = { lat: toLat, lng: toLng };
  const found = await Promise.all(tilesBetween(from, to).map((t: Tile) => paths(`${t.x}/${t.y}`)));
  return wayOnFoot(found.flat(), from, to);
});

/** The way along the footpaths of the map, worked out on the phone. null when the map has none, or does not answer in time. */
export function footpath(from: Point, to: Point): Promise<StreetWalk | null> {
  const way = ways([from.lat, from.lng, to.lat, to.lng].join(',')).catch(() => null);
  return Promise.race([way, new Promise<null>((r) => setTimeout(() => r(null), WAIT_MS))]);
}
