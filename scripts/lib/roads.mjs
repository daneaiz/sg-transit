// Finds the roads each bus takes from stop to stop, on OpenStreetMap's roads.

const M_PER_LAT = 111_320;
const M_PER_LNG = M_PER_LAT * Math.cos(1.35 * Math.PI / 180);
const CELL_M = 100;
/** How far from a stop its road may be. */
const NEAR_M = 60;
const MAX_CHOICES = 8;
/** What a U-turn costs, in metres of road. Free where the road ends. */
const U_TURN_M = 400;
/** What it costs to have the stop on the right: buses drive on the left. */
const WRONG_SIDE_M = 100;

/**
 * Every road as one-way pieces between two nodes: from[e] to to[e], length m, and cost, which is more on roads a bus seldom takes.
 * ways: Overpass elements with nodes, geometry and tags.
 */
export function buildRoads(ways) {
  const ids = new Map();
  const r = { x: [], y: [], out: [], from: [], to: [], length: [], cost: [], way: [], cells: new Map() };
  const nodeOf = (id, at) => {
    if (!ids.has(id)) {
      ids.set(id, r.x.length);
      r.x.push(at.lon * M_PER_LNG);
      r.y.push(at.lat * M_PER_LAT);
      r.out.push([]);
    }
    return ids.get(id);
  };
  const add = (a, b, weight, way) => {
    const length = Math.hypot(r.x[a] - r.x[b], r.y[a] - r.y[b]);
    if (!length) return;
    const e = r.from.length;
    r.out[a].push(e);
    r.from.push(a);
    r.to.push(b);
    r.length.push(length);
    r.cost.push(length * weight);
    r.way.push(way);
    const [x0, x1] = [r.x[a], r.x[b]].sort((p, q) => p - q).map((v) => Math.floor(v / CELL_M));
    const [y0, y1] = [r.y[a], r.y[b]].sort((p, q) => p - q).map((v) => Math.floor(v / CELL_M));
    for (let x = x0; x <= x1; x++) {
      for (let y = y0; y <= y1; y++) {
        const key = `${x},${y}`;
        if (r.cells.has(key)) r.cells.get(key).push(e);
        else r.cells.set(key, [e]);
      }
    }
  };
  for (const { id, nodes, geometry, tags = {} } of ways) {
    if (!nodes || !geometry) continue;
    const forBuses = tags.highway === "busway" || ["yes", "designated"].includes(tags.bus ?? tags.psv);
    let weight = 1;
    if (tags.highway === "service" && !forBuses) weight = 1.4;
    if (["private", "no"].includes(tags.access) && !forBuses) weight = 2.5;
    const backwards = tags.oneway === "-1";
    const busesBothWays = tags["oneway:bus"] === "no" || tags["oneway:psv"] === "no" || /opposite/.test(tags.busway ?? "");
    const oneWay = !busesBothWays
      && (backwards || tags.oneway === "yes" || tags.junction === "roundabout" || (tags.highway === "motorway" && tags.oneway !== "no"));
    for (let i = 1; i < nodes.length; i++) {
      const a = nodeOf(nodes[i - 1], geometry[i - 1]), b = nodeOf(nodes[i], geometry[i]);
      if (!oneWay || !backwards) add(a, b, weight, id);
      if (!oneWay || backwards) add(b, a, weight, id);
    }
  }
  return r;
}

/** The pieces of road a bus at the stop may be on, and how far along (t, 0 to 1), the likeliest first. */
function choicesAt(r, stop) {
  const x = stop.lng * M_PER_LNG, y = stop.lat * M_PER_LAT;
  const best = new Map(), seen = new Set();
  for (const dx of [-1, 0, 1]) {
    for (const dy of [-1, 0, 1]) {
      for (const e of r.cells.get(`${Math.floor(x / CELL_M) + dx},${Math.floor(y / CELL_M) + dy}`) ?? []) {
        if (seen.has(e)) continue;
        seen.add(e);
        const ax = r.x[r.from[e]], ay = r.y[r.from[e]];
        const vx = r.x[r.to[e]] - ax, vy = r.y[r.to[e]] - ay;
        const t = Math.max(0, Math.min(1, ((x - ax) * vx + (y - ay) * vy) / (vx * vx + vy * vy)));
        const ox = x - ax - t * vx, oy = y - ay - t * vy;
        const away = Math.hypot(ox, oy);
        if (away > NEAR_M) continue;
        const onLeft = vx * oy - vy * ox > 0 || away < 3;
        const cost = away * 3 + (onLeft ? 0 : WRONG_SIDE_M) + (r.cost[e] > r.length[e] * 1.1 ? 40 : 0);
        // One for each way a road runs: its other pieces nearby would say the same.
        const key = `${r.way[e]} ${Math.sign(vx)} ${Math.sign(vy)}`;
        if (!best.has(key) || cost < best.get(key).cost) best.set(key, { e, t, cost });
      }
    }
  }
  return [...best.values()].sort((a, b) => a.cost - b.cost).slice(0, MAX_CHOICES);
}

function makeHeap() {
  const keys = [], values = [];
  return {
    get size() { return keys.length; },
    clear() { keys.length = values.length = 0; },
    push(key, value) {
      let i = keys.length;
      while (i) {
        const up = (i - 1) >> 1;
        if (keys[up] <= key) break;
        keys[i] = keys[up];
        values[i] = values[up];
        i = up;
      }
      keys[i] = key;
      values[i] = value;
    },
    pop() {
      const top = [keys[0], values[0]];
      const key = keys.pop(), value = values.pop();
      const n = keys.length;
      if (n) {
        let i = 0;
        for (;;) {
          let c = 2 * i + 1;
          if (c >= n) break;
          if (c + 1 < n && keys[c + 1] < keys[c]) c++;
          if (keys[c] >= key) break;
          keys[i] = keys[c];
          values[i] = values[c];
          i = c;
        }
        keys[i] = key;
        values[i] = value;
      }
      return top;
    },
  };
}

/** Finds the shortest ways from one choice to several others: each { cost, length, path }, or null past maxCost. */
function makeFinder(r) {
  const n = r.from.length;
  const costs = new Float64Array(n), run = new Int32Array(n), before = new Int32Array(n);
  const heap = makeHeap();
  let now = 0;
  return (start, ends, maxCost) => {
    now++;
    heap.clear();
    const found = ends.map(() => null), wanted = new Map();
    ends.forEach((end, i) => {
      if (end.e === start.e && end.t >= start.t) {
        found[i] = { cost: r.cost[end.e] * (end.t - start.t), length: r.length[end.e] * (end.t - start.t), path: [end.e] };
      } else {
        wanted.set(end.e, [...(wanted.get(end.e) ?? []), i]);
      }
    });
    const goOn = (e, cost) => {
      const exits = r.out[r.to[e]];
      for (const next of exits) {
        const c = cost + (r.to[next] === r.from[e] && exits.length > 1 ? U_TURN_M : 0);
        if (c > maxCost || (run[next] === now && c >= costs[next])) continue;
        run[next] = now;
        costs[next] = c;
        before[next] = e;
        heap.push(c, next);
      }
    };
    goOn(start.e, r.cost[start.e] * (1 - start.t));
    while (heap.size && wanted.size) {
      const [cost, e] = heap.pop();
      if (cost > costs[e]) continue;
      if (wanted.has(e)) {
        const path = [e];
        let length = r.length[start.e] * (1 - start.t);
        for (let p = before[e]; p !== start.e; p = before[p]) {
          path.push(p);
          length += r.length[p];
        }
        path.push(start.e);
        path.reverse();
        for (const i of wanted.get(e)) found[i] = { cost: cost + r.cost[e] * ends[i].t, length: length + r.length[e] * ends[i].t, path };
        wanted.delete(e);
      }
      goOn(e, cost + r.cost[e]);
    }
    return found;
  };
}

/** Whether a way is about as long as LTA says the bus goes there. LTA rounds to 100 m. */
export const fits = (metres, km) => Math.abs(metres - km * 1000) <= Math.max(150, km * 250);

/**
 * The way of each bus from each stop to the next, as { [from + to]: [lat, lng][] }, for the ways that fit LTA's distances on every
 * route that has them. Each route is matched as a whole, so that a bus leaves a stop on the road it came by.
 */
export function matchRoutes(busRoutes, stops, r) {
  const byCode = new Map(stops.map((s) => [s.code, s]));
  const find = makeFinder(r);
  const choices = new Map(), ways = new Map();
  const choicesOf = (code) => {
    if (!choices.has(code)) choices.set(code, byCode.has(code) ? choicesAt(r, byCode.get(code)) : []);
    return choices.get(code);
  };
  const waysOf = (a, b, km) => {
    const key = a + b;
    if (!ways.has(key)) ways.set(key, choicesOf(a).map((c) => find(c, choicesOf(b), km * 2500 + 1500)));
    return ways.get(key);
  };
  /** By pair of stops: the ways found, how many routes take each, and LTA's distances. */
  const pairs = new Map();
  for (const route of Object.values(busRoutes).flat()) {
    const at = route.stops.map((code, i) => ({ code, km: route.km[i] })).filter((s) => choicesOf(s.code).length);
    if (at.length < 2) continue;
    let costs = choicesOf(at[0].code).map((c) => c.cost);
    const from = [];
    for (let i = 1; i < at.length; i++) {
      const km = at[i].km - at[i - 1].km;
      const between = waysOf(at[i - 1].code, at[i].code, Math.max(km, 0.05));
      const best = choicesOf(at[i].code).map((choice, j) => costs.reduce((min, cost, k) => {
        const way = between[k][j];
        // No way at all still has a cost, so that the rest of the route is matched.
        const total = cost + choice.cost + (way ? way.cost + Math.max(0, Math.abs(way.length - km * 1000) - 100) : 10_000);
        return total < min.total ? { total, k } : min;
      }, { total: Infinity, k: 0 }));
      from.push(best.map((b) => b.k));
      costs = best.map((b) => b.total);
    }
    let j = costs.indexOf(Math.min(...costs));
    for (let i = at.length - 1; i > 0; i--) {
      const k = from[i - 1][j];
      const [a, b] = [at[i - 1].code, at[i].code];
      const key = a + b;
      if (!pairs.has(key)) pairs.set(key, { kms: [], uses: new Map() });
      const pair = pairs.get(key);
      pair.kms.push(at[i].km - at[i - 1].km);
      const way = ways.get(key)[k][j];
      if (way) {
        const use = pair.uses.get(way) ?? { way, start: choicesOf(a)[k], end: choicesOf(b)[j], times: 0 };
        use.times++;
        pair.uses.set(way, use);
      }
      j = k;
    }
  }
  const lines = {};
  for (const [key, { kms, uses }] of [...pairs].sort(([a], [b]) => (a < b ? -1 : 1))) {
    const best = [...uses.values()].filter(({ way }) => kms.every((km) => fits(way.length, km))).sort((a, b) => b.times - a.times)[0];
    if (best) lines[key] = lineOf(r, best);
  }
  return { lines, pairs: pairs.size };
}

function lineOf(r, { way, start, end }) {
  const along = ({ e, t }) => {
    const [a, b] = [r.from[e], r.to[e]];
    return [r.y[a] + (r.y[b] - r.y[a]) * t, r.x[a] + (r.x[b] - r.x[a]) * t];
  };
  const corners = way.path.slice(0, -1).map((e) => [r.y[r.to[e]], r.x[r.to[e]]]);
  return simplify([along(start), ...corners, along(end)], 3).map(([y, x]) => [y / M_PER_LAT, x / M_PER_LNG]);
}

/** Drops points that lie within m metres of the line without them. Points in metres. */
export function simplify(points, m) {
  if (points.length < 3) return points;
  const [a, b] = [points[0], points[points.length - 1]];
  const [vy, vx] = [b[0] - a[0], b[1] - a[1]];
  const long = vx * vx + vy * vy;
  let far = 0, at = 0;
  points.forEach(([y, x], i) => {
    const t = long ? Math.max(0, Math.min(1, ((x - a[1]) * vx + (y - a[0]) * vy) / long)) : 0;
    const d = Math.hypot(x - a[1] - t * vx, y - a[0] - t * vy);
    if (d > far) [far, at] = [d, i];
  });
  if (far <= m) return [a, b];
  return [...simplify(points.slice(0, at + 1), m).slice(0, -1), ...simplify(points.slice(at), m)];
}

/** A line as text, to 5 decimals, the way Google Maps writes them. */
export function encodeLine(points) {
  let text = "", last = [0, 0];
  for (const point of points) {
    const now = point.map((v) => Math.round(v * 1e5));
    for (const i of [0, 1]) {
      const d = now[i] - last[i];
      let v = d < 0 ? ~(d << 1) : d << 1;
      for (; v >= 32; v >>= 5) text += String.fromCharCode((32 | (v & 31)) + 63);
      text += String.fromCharCode(v + 63);
    }
    last = now;
  }
  return text;
}
