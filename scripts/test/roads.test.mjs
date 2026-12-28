import { describe, expect, it } from "vitest";
import { buildRoads, encodeLine, fits, matchRoutes, simplify } from "../lib/roads.mjs";

// A block of streets, 0.001 degrees (111 m) a side: 1 to 9, three by three, 1 at the bottom left.
const at = (n) => ({ lat: 1.35 + Math.floor((n - 1) / 3) * 0.001, lon: 103.8 + ((n - 1) % 3) * 0.001 });
const way = (id, nodes, tags = {}) => ({ id, nodes, geometry: nodes.map(at), tags: { highway: "residential", ...tags } });
const stop = (code, lat, lng) => ({ code, lat, lng });
const match = (ways, km = 0.4) => matchRoutes(
  { 1: [{ stops: ["a", "b"], km: [0, km] }] },
  // On the left of a bus going east along the bottom, and of one going north up the right.
  [stop("a", 1.3501, 103.8005), stop("b", 1.3515, 103.8019)], buildRoads(ways),
);
const rounded = (line) => line.map((p) => p.map((v) => +v.toFixed(4)));

describe("matchRoutes", () => {
  it("follows the streets round the corner", () => {
    const { lines, pairs } = match([way(1, [1, 2, 3]), way(2, [3, 6, 9])], 0.3);
    expect(pairs).toBe(1);
    expect(rounded(lines.ab)).toEqual([[1.35, 103.8005], [1.35, 103.802], [1.3515, 103.802]]);
  });
  it("keeps to one-way streets", () => {
    const blocked = [way(1, [1, 2, 3]), way(2, [3, 6], { oneway: "-1" }), way(3, [6, 9]), way(4, [2, 5, 6])];
    expect(rounded(match(blocked).lines.ab)).toEqual([[1.35, 103.8005], [1.35, 103.801], [1.351, 103.801], [1.351, 103.802], [1.3515, 103.802]]);
  });
  it("leaves out a way that does not fit LTA's distance, or does not exist", () => {
    expect(match([way(1, [1, 2, 3]), way(2, [3, 6, 9])], 1.5).lines).toEqual({});
    expect(match([way(1, [1, 2]), way(2, [6, 9])]).lines).toEqual({});
  });
});

it("fits allows for LTA's rounding", () => {
  expect([fits(340, 0.2), fits(360, 0.2), fits(2400, 2), fits(2600, 2)]).toEqual([true, false, true, false]);
});

it("simplify keeps corners only", () => {
  expect(simplify([[0, 0], [1, 50], [0, 100], [80, 100]], 3)).toEqual([[0, 0], [0, 100], [80, 100]]);
});

it("encodeLine writes an encoded polyline", () => {
  expect(encodeLine([[38.5, -120.2], [40.7, -120.95], [43.252, -126.453]])).toBe("_p~iF~ps|U_ulLnnqC_mqNvxq`@");
});
