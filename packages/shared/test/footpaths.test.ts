import { describe, expect, it } from "vitest";
import { distanceKm, pathsInTile, tilesBetween, wayOnFoot, type Path } from "../src";

const KM = (6371 * Math.PI) / 180;
const COS = Math.cos((1.31 * Math.PI) / 180);
/** In metres north and east. */
const at = (north: number, east: number) => ({ lat: 1.31 + north / 1000 / KM, lng: 103.93 + east / 1000 / (KM * COS) });
const path = (spots: [number, number][], more: Partial<Path> = {}): Path => ({
  level: 0, slow: 1, line: spots.map(([n, e]) => [at(n, e).lat, at(n, e).lng]), ...more,
});

describe("wayOnFoot", () => {
  const home = at(0, 0), gate = at(100, 100);
  it("follows the paths, turning where one meets the middle of another", () => {
    const way = wayOnFoot([path([[0, 3], [0, 150]]), path([[2, 100], [100, 100]])], home, gate)!;
    expect(way.km * 1000).toBeCloseTo(200, -1);
    expect(way.line[0]).toEqual([home.lat, home.lng]);
    expect(way.line.at(-1)).toEqual([gate.lat, gate.lng]);
    const corner = at(0, 100);
    expect(Math.min(...way.line.map(([lat, lng]) => distanceKm({ lat, lng }, corner))) * 1000).toBeLessThan(3);
  });
  it("turns where two paths cross, but not from a bridge to what is under it", () => {
    const along = path([[0, 0], [0, 150]]);
    const across: [number, number][] = [[-50, 100], [100, 100]];
    expect(wayOnFoot([along, path(across)], home, gate)!.km * 1000).toBeCloseTo(200, 0);
    expect(wayOnFoot([along, path(across, { level: 1 })], home, gate)).toBeNull();
  });
  it("prefers a path to a road about as long", () => {
    const road = path([[0, 0], [100, 0], [100, 100]], { slow: 1.6 }), foot = path([[0, 0], [0, 105], [100, 105], [100, 100]]);
    expect(wayOnFoot([road, foot], home, gate)!.line.some(([lat, lng]) => distanceKm({ lat, lng }, at(0, 105)) < 0.001)).toBe(true);
  });
  it("finds none without paths, when they do not meet, or when they lead a long way round", () => {
    expect(wayOnFoot([], home, gate)).toBeNull();
    expect(wayOnFoot([path([[0, 0], [0, 40]]), path([[60, 100], [100, 100]])], home, gate)).toBeNull();
    expect(wayOnFoot([path([[0, 0], [-140, 0], [-140, 240], [100, 240], [100, 100]])], home, gate)).toBeNull();
  });
});

describe("tilesBetween", () => {
  it("has one tile for a short way, and its neighbour near the edge", () => {
    expect(tilesBetween({ lat: 1.3265, lng: 103.889 }, { lat: 1.3255, lng: 103.89 })).toEqual([{ x: 12920, y: 8131 }]);
    const edge = (12920 / 2 ** 14) * 360 - 180;
    expect(tilesBetween({ lat: 1.3265, lng: edge + 0.0005 }, { lat: 1.3265, lng: edge + 0.001 })).toHaveLength(2);
  });
});

describe("pathsInTile", () => {
  const num = (n: number): number[] => (n < 128 ? [n] : [(n & 127) | 128, ...num(Math.floor(n / 128))]);
  const field = (id: number, body: number | number[]) =>
    (typeof body === "number" ? [...num(id * 8), ...num(body)] : [...num(id * 8 + 2), ...num(body.length), ...body]);
  const chars = (s: string) => [...s].map((c) => c.charCodeAt(0));
  const zig = (n: number) => (n < 0 ? -n * 2 - 1 : n * 2);
  const feature = (type: number, tags: number[], draw: number[]) =>
    field(2, [...field(2, tags.flatMap(num)), ...field(3, type), ...field(4, draw.flatMap(num))]);
  // Moves to the middle of the tile, then a line 100 to the left and one 200 down.
  const draw = [9, zig(2048), zig(2048), 18, zig(-100), zig(0), zig(0), zig(200)];
  const layer = (name: string) => field(3, [
    ...field(1, chars(name)), ...field(5, 4096),
    ...["class", "layer", "foot"].flatMap((k) => field(3, chars(k))),
    ...field(4, field(1, chars("path"))), ...field(4, field(1, chars("motorway"))), ...field(4, field(6, zig(-1))), ...field(4, field(1, chars("no"))),
    ...feature(2, [0, 0, 1, 2], draw), ...feature(2, [0, 1], draw), ...feature(2, [0, 0, 2, 3], draw), ...feature(3, [0, 0], draw),
  ]);
  const tile = { x: 12920, y: 8131 };
  it("reads the lines that can be walked, with where they are", () => {
    const paths = pathsInTile(Uint8Array.from([...layer("water"), ...layer("transportation")]), tile);
    expect(paths).toHaveLength(1);
    const [{ line, level, slow }] = paths;
    expect({ level, slow, points: line.length }).toEqual({ level: -1, slow: 1, points: 3 });
    expect(tilesBetween({ lat: line[0][0], lng: line[0][1] }, { lat: line[2][0], lng: line[2][1] })).toEqual([tile]);
    expect(line[0][1]).toBeCloseTo(((12920.5 / 2 ** 14) * 360) - 180, 9);
    expect(line[1][1]).toBeLessThan(line[0][1]);
    expect(line[2][0]).toBeLessThan(line[1][0]);
  });
  it("has none in a tile without roads, and refuses one that is cut short", () => {
    expect(pathsInTile(Uint8Array.from(layer("water")), tile)).toEqual([]);
    expect(() => pathsInTile(Uint8Array.from(layer("transportation").slice(0, -5)), tile)).toThrow();
  });
});
