import { distanceKm, type Point } from "./geo";
import type { StreetWalk } from "./gates";

// The way on foot between two places close together, along the paths and small roads of the map the app draws. A map service
// that gives directions leads round an estate; the map itself has the paths between its blocks.
// The map is OpenStreetMap, in vector tiles: https://github.com/mapbox/vector-tile-spec, with OpenMapTiles' names.

/** level: what is over or under something else does not meet it. slow: how much longer than a path it counts as. */
export type Path = { line: [lat: number, lng: number][]; level: number; slow: number };
export type Tile = { x: number; y: number };

/** As close as the tiles go. */
export const TILE_ZOOM = 14;
/** How far to the side of a straight line a way may lead. */
const AROUND_KM = 0.15;
/** Lines this close meet: the tiles leave out the points where one path joins the middle of another. */
const MEET_KM = 0.004;
/** From a door to a path there may be no line at all. Those not much further than the nearest will do as well. */
const NEARLY = { times: 1.3, km: 0.008 };
const OFF_PATH = 1.5;
/** A way this much longer than a straight line is not the one people take: something is missing on the map. */
const TOO_LONG = { times: 1.8, km: 0.03 };
/** Paths come first. Large roads have a pavement, though the map does not always say so. */
const SLOW: Record<string, number> = { path: 1, track: 1, service: 1.3, minor: 1.3, tertiary: 1.6, secondary: 1.6, primary: 1.6 };

const tileX = (lng: number) => ((lng + 180) / 360) * 2 ** TILE_ZOOM;
const tileY = (lat: number) => {
  const r = (lat * Math.PI) / 180;
  return ((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * 2 ** TILE_ZOOM;
};

const KM_PER_DEGREE = (6371 * Math.PI) / 180;
const bounds = (a: Point, b: Point) => {
  const lat = AROUND_KM / KM_PER_DEGREE, lng = lat / Math.cos((a.lat * Math.PI) / 180);
  return {
    south: Math.min(a.lat, b.lat) - lat, north: Math.max(a.lat, b.lat) + lat,
    west: Math.min(a.lng, b.lng) - lng, east: Math.max(a.lng, b.lng) + lng,
  };
};

/** The tiles with the paths between two places. */
export function tilesBetween(a: Point, b: Point): Tile[] {
  const { south, north, west, east } = bounds(a, b);
  const tiles: Tile[] = [];
  for (let x = Math.floor(tileX(west)); x <= Math.floor(tileX(east)); x++) {
    for (let y = Math.floor(tileY(north)); y <= Math.floor(tileY(south)); y++) tiles.push({ x, y });
  }
  return tiles;
}

type Field = { id: number; value: number; bytes?: Uint8Array };

/** The fields of a protocol buffer message. */
function* fields(buf: Uint8Array): Generator<Field> {
  let at = 0;
  const varint = () => {
    let value = 0, scale = 1, byte: number;
    do {
      if (at >= buf.length) throw new Error("The tile is cut short.");
      byte = buf[at++];
      value += (byte & 127) * scale;
      scale *= 128;
    } while (byte & 128);
    return value;
  };
  while (at < buf.length) {
    const key = varint(), id = Math.floor(key / 8), wire = key & 7;
    if (wire === 0) yield { id, value: varint() };
    else if (wire === 2) {
      const length = varint();
      if (at + length > buf.length) throw new Error("The tile is cut short.");
      const bytes = buf.subarray(at, at + length);
      at += length;
      yield { id, value: 0, bytes };
    } else if (wire === 1 || wire === 5) {
      at += wire === 1 ? 8 : 4;
      yield { id, value: 0 };
    } else throw new Error("Not a tile.");
  }
}

function numbers(buf: Uint8Array): number[] {
  const all: number[] = [];
  let value = 0, scale = 1;
  for (const byte of buf) {
    value += (byte & 127) * scale;
    scale *= 128;
    if (byte < 128) {
      all.push(value);
      value = 0;
      scale = 1;
    }
  }
  return all;
}

const text = (buf: Uint8Array) => String.fromCharCode(...buf);
const signed = (n: number) => (n % 2 === 0 ? n / 2 : -(n + 1) / 2);

/** What a tile has that can be walked on. */
export function pathsInTile(buf: Uint8Array, tile: Tile): Path[] {
  for (const layer of fields(buf)) {
    if (layer.id !== 3 || !layer.bytes) continue;
    const all = [...fields(layer.bytes)];
    if (text(all.find((f) => f.id === 1)?.bytes ?? new Uint8Array()) !== "transportation") continue;
    const extent = all.find((f) => f.id === 5)?.value ?? 4096;
    const keys = all.flatMap((f) => (f.id === 3 && f.bytes ? [text(f.bytes)] : []));
    const values = all.flatMap((f) => {
      if (f.id !== 4 || !f.bytes) return [];
      const [v] = fields(f.bytes);
      return [!v ? undefined : v.id === 1 && v.bytes ? text(v.bytes) : v.id === 6 ? signed(v.value) : v.value];
    });
    const place = (x: number, y: number): [number, number] => {
      const n = Math.PI * (1 - (2 * (tile.y + y / extent)) / 2 ** TILE_ZOOM);
      return [(Math.atan(Math.sinh(n)) * 180) / Math.PI, ((tile.x + x / extent) / 2 ** TILE_ZOOM) * 360 - 180];
    };
    return all.flatMap((f): Path[] => {
      if (f.id !== 2 || !f.bytes) return [];
      const parts = [...fields(f.bytes)];
      // Lines only: a square, or a bridge, is an area.
      if (parts.find((q) => q.id === 3)?.value !== 2) return [];
      const tags = numbers(parts.find((q) => q.id === 2)?.bytes ?? new Uint8Array());
      const tag = (name: string) => {
        for (let i = 0; i + 1 < tags.length; i += 2) if (keys[tags[i]] === name) return values[tags[i + 1]];
        return undefined;
      };
      const slow = SLOW[String(tag("class"))];
      if (slow === undefined || tag("foot") === "no") return [];
      const crossing = { bridge: 1, tunnel: -1 }[String(tag("brunnel"))] ?? 0;
      const level = Number(tag("layer") ?? crossing);
      return linesOf(numbers(parts.find((q) => q.id === 4)?.bytes ?? new Uint8Array()))
        .map((line) => ({ level, slow, line: line.map(([x, y]) => place(x, y)) }));
    });
  }
  return [];
}

/** The lines a feature is drawn with, in the tile's own units. */
function linesOf(draw: number[]): [number, number][][] {
  const lines: [number, number][][] = [];
  let x = 0, y = 0;
  for (let i = 0; i < draw.length;) {
    const command = draw[i] & 7;
    let times = draw[i++] >> 3;
    if (command !== 1 && command !== 2) continue;
    for (; times > 0 && i + 1 < draw.length; times--) {
      x += signed(draw[i++]);
      y += signed(draw[i++]);
      if (command === 1) lines.push([]);
      lines[lines.length - 1]?.push([x, y]);
    }
  }
  return lines;
}

/** In km east and north of where the way starts. */
type Spot = [east: number, north: number];
type Piece = { a: Spot; b: Spot; level: number; slow: number };
const apart = (a: Spot, b: Spot) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/** The point of a piece nearest to a spot, and how far along it that is, from 0 to 1. */
function nearestOn({ a, b }: Piece, q: Spot): { t: number; at: Spot } {
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
  const long = dx * dx + dy * dy;
  const t = long === 0 ? 0 : Math.max(0, Math.min(1, ((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / long));
  return { t, at: [a[0] + t * dx, a[1] + t * dy] };
}

/** How far along each of two pieces they cross. null when they do not. */
function crossing(p: Piece, q: Piece): [number, number] | null {
  const r = [p.b[0] - p.a[0], p.b[1] - p.a[1]], s = [q.b[0] - q.a[0], q.b[1] - q.a[1]], d = [q.a[0] - p.a[0], q.a[1] - p.a[1]];
  const across = r[0] * s[1] - r[1] * s[0];
  if (across === 0) return null;
  const t = (d[0] * s[1] - d[1] * s[0]) / across, u = (d[0] * r[1] - d[1] * r[0]) / across;
  return t > 0 && t < 1 && u > 0 && u < 1 ? [t, u] : null;
}

/** Cuts the pieces where they meet or cross, so that a way can turn there. */
function joined(pieces: Piece[]): Piece[] {
  const cuts = pieces.map((): { t: number; at: Spot }[] => []);
  const links: Piece[] = [];
  const box = pieces.map(({ a, b }) => [Math.min(a[0], b[0]), Math.max(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[1], b[1])]);
  const apartBy = (i: number, j: number, gap: number) =>
    box[i][0] > box[j][1] + gap || box[j][0] > box[i][1] + gap || box[i][2] > box[j][3] + gap || box[j][2] > box[i][3] + gap;
  for (let i = 0; i < pieces.length; i++) {
    for (let j = 0; j < pieces.length; j++) {
      if (i === j || apartBy(i, j, MEET_KM)) continue;
      for (const end of [pieces[i].a, pieces[i].b]) {
        const near = nearestOn(pieces[j], end), gap = apart(near.at, end);
        if (gap > MEET_KM) continue;
        cuts[j].push(near);
        if (gap > 0) links.push({ a: end, b: near.at, level: 0, slow: 1 });
      }
      if (i > j || pieces[i].level !== pieces[j].level) continue;
      const cross = crossing(pieces[i], pieces[j]);
      if (!cross) continue;
      const { a, b } = pieces[i];
      const at: Spot = [a[0] + cross[0] * (b[0] - a[0]), a[1] + cross[0] * (b[1] - a[1])];
      cuts[i].push({ t: cross[0], at });
      cuts[j].push({ t: cross[1], at });
    }
  }
  const cut = pieces.flatMap((piece, i) => {
    const spots = [piece.a, ...cuts[i].sort((p, q) => p.t - q.t).map((c) => c.at), piece.b];
    return spots.slice(1).map((b, k): Piece => ({ ...piece, a: spots[k], b }));
  });
  return [...cut, ...links];
}

/** The best way from one place to another along the paths. null when there is none, or only a long way round. */
export function wayOnFoot(paths: Path[], from: Point, to: Point): StreetWalk | null {
  const east = KM_PER_DEGREE * Math.cos((from.lat * Math.PI) / 180);
  const spot = (lat: number, lng: number): Spot => [(lng - from.lng) * east, (lat - from.lat) * KM_PER_DEGREE];
  const { south, north, west, east: right } = bounds(from, to);
  const pieces = joined(paths.flatMap(({ line, level, slow }) => line.slice(1).flatMap((b, i): Piece[] => {
    const a = line[i];
    const outside = Math.max(a[0], b[0]) < south || Math.min(a[0], b[0]) > north || Math.max(a[1], b[1]) < west || Math.min(a[1], b[1]) > right;
    return outside ? [] : [{ a: spot(...a), b: spot(...b), level, slow }];
  })));
  if (pieces.length === 0) return null;

  const spots: Spot[] = [], next: { to: number; km: number }[][] = [];
  const known = new Map<string, number>();
  const node = (s: Spot) => {
    // To the nearest 10 cm.
    const key = `${Math.round(s[0] * 1e4)},${Math.round(s[1] * 1e4)}`;
    const old = known.get(key);
    if (old !== undefined) return old;
    known.set(key, spots.length);
    next.push([]);
    return spots.push(s) - 1;
  };
  const link = (a: Spot, b: Spot, slow: number) => {
    const [i, j] = [node(a), node(b)], km = apart(a, b) * slow;
    next[i].push({ to: j, km });
    next[j].push({ to: i, km });
  };
  for (const { a, b, slow } of pieces) link(a, b, slow);
  const ends = [spot(from.lat, from.lng), spot(to.lat, to.lng)];
  for (const end of ends) {
    const near = pieces.map((piece) => {
      const { at } = nearestOn(piece, end);
      return { piece, at, km: apart(at, end) };
    });
    const least = Math.min(...near.map((n) => n.km));
    for (const { piece, at, km } of near) {
      if (km > Math.max(least * NEARLY.times, least + NEARLY.km)) continue;
      link(end, at, OFF_PATH);
      link(at, piece.a, piece.slow);
      link(at, piece.b, piece.slow);
    }
  }

  const [start, goal] = ends.map(node);
  const best = spots.map(() => Infinity), before = spots.map(() => -1), done = spots.map(() => false);
  best[start] = 0;
  for (;;) {
    let i = -1;
    for (let j = 0; j < spots.length; j++) if (!done[j] && best[j] < (i < 0 ? Infinity : best[i])) i = j;
    if (i < 0) return null;
    if (i === goal) break;
    done[i] = true;
    for (const step of next[i]) {
      if (best[i] + step.km >= best[step.to]) continue;
      best[step.to] = best[i] + step.km;
      before[step.to] = i;
    }
  }
  const way: Spot[] = [];
  for (let i = goal; i >= 0; i = before[i]) way.unshift(spots[i]);
  const km = way.slice(1).reduce((sum, s, i) => sum + apart(way[i], s), 0);
  const straight = distanceKm(from, to);
  if (km > Math.max(straight * TOO_LONG.times, straight + TOO_LONG.km)) return null;
  const line = way.map(([x, y]): [number, number] => [from.lat + y / KM_PER_DEGREE, from.lng + x / east]);
  line[0] = [from.lat, from.lng];
  line[line.length - 1] = [to.lat, to.lng];
  return { km, line };
}
