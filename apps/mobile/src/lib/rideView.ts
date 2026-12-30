import {
  bearingAt, canAdvance, distanceKm, FIX_FRESH_MS, formatKm, isGoodFix, lastKnown, legAward, legLine, lineColor, lineUntil, locationLost, pointAtKm, seenKey, stations, stopOnLine, theme, timeIndex, timeKm,
  isRide, type MapColors, type ActiveTrip, type Collection, type DirectionState, type Fix, type Point, type Station, type TripLogEntry, type LegAward, type TripEffect, type TripLeg, type TripPlan,
} from '@transport/shared';
import { lightApp } from './flavour';
import { boundsOf } from './mapData';
import type { Sound } from './sounds';
import type { LocationState } from './tripLocation';

// What the riding and result screens show, worked out from the trip. Pure, so it can be tested without a phone.

export type RideSummary = {
  nextLabel: string; nextName: string; pointsSoFar: number;
  boardText: string | null; boardEnabled: boolean;
};

const isVehicle = (leg: TripLeg) => leg.mode !== 'walk';

/**
 * The header and board button. boardingReady: the caller's boarding gate has evidence, or location is not
 * granted (then the trip boards without evidence and earns nothing).
 */
export function rideSummary(t: ActiveTrip, c: Collection, boardingReady: boolean): RideSummary {
  const leg = t.plan.legs[t.leg], s = t.legs[t.leg];
  const waiting = isVehicle(leg) && s.status === 'waiting';
  const riding = isVehicle(leg) && s.status === 'riding';

  let nextLabel: string, nextName: string;
  if (!isVehicle(leg)) {
    nextLabel = 'Walk to';
    nextName = t.leg === t.plan.legs.length - 1 ? t.to : leg.towards;
  } else if (waiting) {
    nextLabel = 'Board at';
    nextName = leg.stops[0].name;
  } else {
    nextLabel = leg.mode === 'bus' ? 'Next stop' : 'Next station';
    nextName = leg.stops[Math.min(s.reached + 1, leg.stops.length - 1)].name;
  }

  let points = 0;
  if (!t.noPoints) {
    points = t.legs.reduce((sum, l) => sum + (l.award?.points ?? 0), 0);
    if (riding) {
      // What the leg would earn if it ended here, as "End trip here" would award it.
      points += legAward(leg, s.reached, new Set([...c.seen, ...t.seen]), new Set([...c.rode, ...t.rode]),
        t.vehicleLegsBoarded > 1).points;
    }
  }

  const boardText = !waiting ? null : leg.mode === 'bus' ? `I've boarded bus ${leg.service}` : "I've boarded the train";
  return {
    nextLabel, nextName, pointsSoFar: points,
    boardText, boardEnabled: boardText !== null && boardingReady,
  };
}

const NO_FIX_MS = 60_000;

/**
 * Location is granted but no fix of any kind has arrived for 60 s, counted from when the leg became current or
 * from the last fix if that came later: the board button then works without evidence, so no one is stuck.
 */
export function noFixFallback(lastFixAt: number | null, legSince: number, now: number): boolean {
  return now - Math.max(lastFixAt ?? legSince, legSince) >= NO_FIX_MS;
}

export type BoardingGate = {
  /** Granted, but no fix for 60 s: the screen treats location as off. */
  noFixes: boolean;
  /** The board button works. */
  ready: boolean;
  /** What tapping it boards with; at is null for "now". */
  evidence: 'moving' | 'underground' | 'none';
  at: number | null;
};

/**
 * The board button for the current leg. Evidence, once found, always wins: losing fixes underground is itself
 * evidence. Without it, these board with none (no points), so no one is stuck: location denied or imprecise;
 * granted with no fix for 60 s; or granted with 30 s of fast movement the gate could not prove (movingUnproven).
 * Waits while the permission is unknown or the location card is still asking.
 * since: when the leg became current or the app last returned to the foreground, whichever is later.
 *
 * Below ground a phone gives odd fixes, good and rough, that never show a train moving. So on a train the rider's
 * word is enough once they have been at the station (inStation) or have just come off another train (changing): it
 * counts as underground, boarded at the tap. Anywhere else, 60 s of waiting boards without evidence, whatever fixes come.
 */
export function boardingGate(o: {
  location: LocationState; waiting: boolean; evidence?: { kind: 'moving' | 'underground'; at: number };
  lastFixAt: number | null; since: number; now: number; movingUnproven?: boolean;
  train?: boolean; inStation?: boolean; changing?: boolean;
}): BoardingGate {
  if (o.evidence) return { noFixes: false, ready: true, evidence: o.evidence.kind, at: o.evidence.at };
  const below = o.train === true && o.waiting && o.location === 'granted';
  if (below && (o.inStation || o.changing)) return { noFixes: false, ready: true, evidence: 'underground', at: null };
  const noFixes = o.location === 'granted' && o.waiting && noFixFallback(o.lastFixAt, o.since, o.now);
  const ready = o.location === 'granted' ? noFixes || o.movingUnproven === true || (below && noFixFallback(null, o.since, o.now))
    : o.location === 'denied' || o.location === 'imprecise';
  return { noFixes, ready, evidence: 'none', at: null };
}

/**
 * The leg the boarding gate watches: the waiting vehicle leg, or the vehicle leg after the walk under way, so
 * being at the station and setting off are caught on the way there. null when there is none.
 */
export function boardingLeg(t: ActiveTrip): number | null {
  const leg = t.plan.legs[t.leg], s = t.legs[t.leg];
  if (isVehicle(leg)) return s.status === 'waiting' ? t.leg : null;
  const next = t.plan.legs[t.leg + 1];
  return s.status === 'riding' && next && isVehicle(next) && t.legs[t.leg + 1].status === 'waiting' ? t.leg + 1 : null;
}

/** Whether the leg under way is a train caught straight after another, ridden with location to where the two meet. */
export function changingTrains(t: ActiveTrip): boolean {
  if (t.plan.legs[t.leg].mode !== 'mrt') return false;
  for (let i = t.leg - 1; i >= 0; i--) {
    const leg = t.plan.legs[i], s = t.legs[i];
    if (isVehicle(leg)) return leg.mode === 'mrt' && s.status === 'done' && s.evidence !== 'none' && s.reached === leg.stops.length - 1;
  }
  return false;
}

/** The gate for the vehicle leg after the walk under way has found evidence: the walk is over (endWalk). */
export const walkOver = (t: ActiveTrip, gateLeg: number | null, evidence: unknown): boolean =>
  evidence !== undefined && gateLeg === t.leg + 1 && !isVehicle(t.plan.legs[t.leg]) && t.legs[t.leg].status === 'riding';

export const boardHint = (leg: TripLeg) =>
  leg.mode === 'bus' ? 'You can tap this once the bus starts moving.'
    : "You can tap this once you're at the station. If your phone can't tell, give it a minute.";

/**
 * What to say when the rider is catching the bus the wrong way, or null. other: the bus going the other way.
 * Only a ride with no destination can follow it instead.
 */
export function wayNotice(
  leg: TripLeg, other: TripLeg, s: DirectionState,
): { title: string; message: string; action?: string } | null {
  // Both ways round a loop end at the same place, so its name says nothing.
  const elsewhere = other.towards !== leg.towards;
  const goes = elsewhere ? `goes to ${other.towards}` : 'goes the other way';
  const right = leg.ride ? `to ${leg.towards}` : `for ${leg.towards}`;
  if (s.wrongWay) {
    const title = 'This bus is going the other way';
    return leg.ride
      ? { title, message: `It ${goes}. ${lightApp ? 'Staying on? Follow it instead.' : 'Follow it to collect its stops.'}`, action: 'Follow this bus' }
      : { title, message: `It ${goes}. Get off at the next stop, cross the road and take bus ${leg.service} back.` };
  }
  if (s.wrongSide) {
    return {
      title: 'Check your side of the road',
      message: `You seem to be at ${other.stops[0].name}. Bus ${leg.service} from there ${goes}. ${
        elsewhere ? `The bus ${right}` : 'Your bus'} stops across the road, at ${leg.stops[0].name}.`,
      ...(leg.ride && { action: 'Ride from this side' }),
    };
  }
  return null;
}

/** What to say when the rider is somewhere else altogether. km: how far from the nearest part of the trip. */
export const farNotice = (km: number): { title: string; message: string; action: string } => ({
  title: 'You’re nowhere near this trip',
  // To the nearest 100 m, so that it does not count along with every step.
  message: `The route is ${formatKm(Math.round(km * 10) / 10)} away. End this trip, then plan a new one from where you are.`,
  action: 'End trip',
});

/** What ending the trip before its destination comes to. */
export const endTripBody = (points: number, to: string): string =>
  lightApp ? `${to} can wait.` : `${points > 0 ? `You keep the ${points} XP you’ve earned.` : 'No XP earned yet.'} ${to} can wait.`;

export const advanceLabel = (leg: TripLeg) => `I'm at the next ${leg.mode === 'bus' ? 'stop' : 'station'}`;

/** The button that ends the walk under way, or null when there is none: at the next stop, or at the end of the trip. */
export function arrivedLabel(t: ActiveTrip): string | null {
  if (isVehicle(t.plan.legs[t.leg]) || t.legs[t.leg].status !== 'riding') return null;
  const next = t.plan.legs[t.leg + 1];
  return next ? `I'm at the ${next.mode === 'bus' ? 'bus stop' : 'station'}` : "I'm here, finish trip";
}

/** The stations to board, change or get off at, once each, where the trip's own dots for them are. */
export function tripStations(plan: TripPlan): Station[] {
  const found: Station[] = [];
  for (const leg of plan.legs.filter((l) => l.mode === 'mrt')) {
    for (const stop of [leg.stops[0], leg.stops.at(-1)]) {
      const station = stop && stations.find((s) => s.name === stop.name);
      if (!station || found.some((f) => f.name === station.name)) continue;
      const { lat, lng } = stopOnLine(leg, stop);
      found.push({ ...station, lat, lng });
    }
  }
  return found;
}

/** inOverview: left out while following the rider, where it would lie over the name of a stop close by. */
export type MapLabel = { key: string; name: string; at: Point; inOverview?: boolean };

/** Closer than this, two names lie over each other when following the rider. Trains are followed from further out. */
const LABELS_KM = { bus: 0.13, walk: 0.13, mrt: 0.5 };
/** The same from a station that has its name and numbers above it. A bus stop this close is named after it. */
const SIGN_KM = { bus: 0.08, walk: 0.08, mrt: 0.5 };

/** The names on the ride's map: the next two stops, where to get off, and where the trip ends. The first of two close by stays. None at the trip's stations, which have signs. */
export function mapLabels(t: ActiveTrip): MapLabel[] {
  const leg = t.plan.legs[t.leg], s = t.legs[t.leg];
  const labels: MapLabel[] = [];
  const signs = tripStations(t.plan);
  const near = (at: Point) =>
    labels.some((l) => distanceKm(l.at, at) < LABELS_KM[leg.mode]) || signs.some((s) => distanceKm(s, at) < SIGN_KM[leg.mode]);
  const add = (key: string, stop: TripLeg['stops'][number] | undefined) => {
    if (!stop) return;
    const at = stopOnLine(leg, stop);
    if (!near(at)) labels.push({ key, name: stop.name, at });
  };
  if (isVehicle(leg)) {
    add('next', leg.stops[s.status === 'waiting' ? 0 : Math.min(s.reached + 1, leg.stops.length - 1)]);
    if (s.status === 'riding') add('after', leg.stops[s.reached + 2]);
  }
  const lastLeg = t.plan.legs[t.plan.legs.length - 1], end = lastLeg.stops.at(-1);
  // A walk to the end of the trip only knows it as "Destination".
  if (isVehicle(leg) || leg !== lastLeg) add('leg-end', leg.stops.at(-1));
  if (end) {
    const at = stopOnLine(lastLeg, end);
    if (!labels.some((l) => l.at.lat === at.lat && l.at.lng === at.lng)) {
      labels.push({ key: 'trip-end', name: t.to, at, ...(near(at) && { inOverview: true }) });
    }
  }
  return labels;
}

/** Whether the place on the map of a train or a walk is a guess, as in a tunnel: no good fix has come for a while. */
export function guessing(t: ActiveTrip, now: number): boolean {
  const s = t.legs[t.leg];
  const { mode } = t.plan.legs[t.leg];
  if (mode === 'bus' || s.status !== 'riding') return false;
  // Just set off on foot, or boarded by a moving fix: the first one is about to come.
  const justSeen = (mode === 'walk' || s.evidence === 'moving') && now - s.startedAt! < FIX_FRESH_MS;
  return locationLost(t, now) && !justSeen;
}

/** Why it is a guess. */
export const guessNote = (state: LocationState, walking = false): string =>
  `${state === 'granted' ? `No GPS ${walking ? 'right now' : 'down here'}` : 'Location is off'}, so we're guessing where you are from ${walking ? 'a normal walking pace' : 'the time you boarded'}.`;

/** Where the phone is, when the rider is on foot or waiting: they may cut through, or stop on the way. null on board, or without a good fix. */
export function placeOnFoot(t: ActiveTrip, fix: Fix | null, now: number): Point | null {
  const onBoard = isVehicle(t.plan.legs[t.leg]) && t.legs[t.leg].status === 'riding';
  return fix && !onBoard && isGoodFix(fix, now) ? { lat: fix.lat, lng: fix.lng } : null;
}

/** Where the timetable puts a train between two fixes: past the station last reached, and not beyond the next. */
export function guessKm(t: ActiveTrip, now: number): number {
  const leg = t.plan.legs[t.leg], { reached } = t.legs[t.leg];
  const next = leg.stops[Math.min(reached + 1, leg.stops.length - 1)];
  return Math.min(Math.max(timeKm(leg, lastKnown(t), now), leg.stops[reached].km), next.km);
}

/** How far past a stop still counts as at it, in km. A train is longer, and its station too. */
const AT_STOP_KM = { bus: 0.05, mrt: 0.1 };

/**
 * On board and still at the stop last reached, so not yet on the way to the next. Goes by the timetable when location is
 * lost, on a bus too: its dot on the map waits at the stop then.
 */
export function atStop(t: ActiveTrip, now: number): boolean {
  const leg = t.plan.legs[t.leg], s = t.legs[t.leg];
  if (!isVehicle(leg) || s.status !== 'riding') return false;
  const stop = leg.stops[s.reached];
  const km = locationLost(t, now) ? guessKm(t, now) : currentKm(t, now);
  const near = AT_STOP_KM[leg.mode === 'bus' ? 'bus' : 'mrt'];
  // By its place too, as its km along the line can be a little out.
  return km - stop.km <= near || distanceKm(pointAtKm(leg, km), stop) <= near;
}

/** On a walk and still where it starts. Goes by the pace of the plan when there is no good location. */
export function atWalkStart(t: ActiveTrip, fix: Fix | null, now: number): boolean {
  const leg = t.plan.legs[t.leg];
  if (leg.mode !== 'walk') return false;
  return (fix && isGoodFix(fix, now) ? distanceKm(fix, leg.stops[0]) : currentKm(t, now)) <= AT_STOP_KM.bus;
}

/** Which ride buttons apply now: the same rules the trip machine uses. */
export function rideButtons(t: ActiveTrip, now: number): { canNext: boolean; showMyStop: boolean; riding: boolean } {
  const leg = t.plan.legs[t.leg], s = t.legs[t.leg];
  if (!isVehicle(leg) || s.status !== 'riding') return { canNext: false, showMyStop: false, riding: false };
  const last = leg.stops.length - 1;
  if (isRide(t)) return { canNext: canAdvance(s.reached, timeIndex(leg, lastKnown(t), now), last - 1), showMyStop: false, riding: true };
  return {
    canNext: canAdvance(s.reached, timeIndex(leg, lastKnown(t), now), last - 1),
    showMyStop: s.reached + 1 >= last,
    riding: true,
  };
}

export type TimelineStop = { /** The bus stop's number or the station's code. */ code: string; name: string; passed: boolean; current: boolean; isNew: boolean };

/** The current leg's stops. New: not yet collected, counted once per leg; the boarding stop earns nothing. */
export function timelineStops(t: ActiveTrip, c: Collection): TimelineStop[] {
  const leg = t.plan.legs[t.leg], s = t.legs[t.leg];
  const known = new Set([...c.seen, ...t.seen]);
  return leg.stops.map((stop, i) => {
    let isNew = false;
    if (isVehicle(leg) && !t.noPoints) {
      const key = seenKey(leg, stop);
      isNew = i > 0 && !known.has(key);
      known.add(key);
    }
    return { code: stop.code, name: stop.name, passed: i < s.reached, current: i === s.reached, isNew };
  });
}

/** How far along the current leg the rider is, for the map marker. */
export function currentKm(t: ActiveTrip, now: number): number {
  const leg = t.plan.legs[t.leg], s = t.legs[t.leg];
  if (s.status === 'waiting') return 0;
  // On from the last place seen, at the pace of the plan.
  if (!isVehicle(leg)) return timeKm(leg, lastKnown(t), now);
  return Math.max(s.km, leg.stops[s.reached].km);
}

const MOVING_SPEED = 10 / 3.6; // m/s

/** Follow mode's map rotation: the GPS course when moving on a good fix, else the line's direction at km. */
export function followBearing(leg: TripLeg, km: number, fix: (Fix & { heading: number | null }) | null, now: number) {
  if (fix && isGoodFix(fix, now) && fix.speed !== null && fix.speed > MOVING_SPEED
    && fix.heading !== null && fix.heading >= 0) {
    return fix.heading;
  }
  return bearingAt(leg, km);
}

export function tripLinesGeoJSON(
  plan: TripPlan, colors: Pick<MapColors, 'ink' | 'walk'> = theme.map,
): GeoJSON.FeatureCollection<GeoJSON.LineString, { kind: TripLeg['mode']; color: string }> {
  return {
    type: 'FeatureCollection',
    features: plan.legs.map((leg) => ({
      type: 'Feature',
      // GeoJSON order is [lng, lat]
      geometry: { type: 'LineString', coordinates: legLine(leg).map(({ lat, lng }) => [lng, lat]) },
      properties: {
        kind: leg.mode,
        color: leg.mode === 'bus' ? colors.ink : leg.mode === 'mrt' ? lineColor(leg.service) : colors.walk,
      },
    })),
  };
}

/** What has been ridden so far: whole legs, then the current one up to km. */
export function passedLines(t: ActiveTrip, km: number): Point[][] {
  return t.plan.legs.slice(0, t.leg + 1).flatMap((leg, i) => {
    if (!isVehicle(leg) || t.legs[i].status === 'waiting') return [];
    const line = lineUntil(leg, i < t.leg ? leg.stops[t.legs[i].reached].km : km);
    return line.length > 1 ? [line] : [];
  });
}

/** How far the trip has ridden: whole legs, then the current one up to km. Walks do not count. */
export const kmRidden = (t: ActiveTrip, km: number): number =>
  t.plan.legs.slice(0, t.leg + 1).reduce((sum, leg, i) =>
    sum + (!isVehicle(leg) || t.legs[i].status === 'waiting' ? 0 : i < t.leg ? leg.stops[t.legs[i].reached].km : km), 0);

/** The stops lit so far. A leg ridden without location lights none. */
export function tripLit(t: ActiveTrip): Point[] {
  return t.plan.legs.slice(0, t.leg + 1).flatMap((leg, i) => {
    const s = t.legs[i];
    const earns = s.award !== undefined || (s.status === 'riding' && !t.noPoints);
    return isVehicle(leg) && earns ? leg.stops.slice(0, s.reached + 1).map((stop) => stopOnLine(leg, stop)) : [];
  });
}

export function tripStopsGeoJSON(plan: TripPlan): GeoJSON.FeatureCollection<GeoJSON.Point> {
  return {
    type: 'FeatureCollection',
    features: plan.legs.filter(isVehicle).flatMap((leg) => leg.stops.map((stop) => {
      const { lat, lng } = stopOnLine(leg, stop);
      return { type: 'Feature' as const, geometry: { type: 'Point' as const, coordinates: [lng, lat] }, properties: {} };
    })),
  };
}

/** [west, south, east, north] around every leg's line and stops. */
export function tripBounds(plan: TripPlan, more: Point[] = []): [number, number, number, number] {
  return boundsOf([...plan.legs.flatMap((leg) => [...legLine(leg), ...leg.stops]), ...more]);
}

/** Where a trip starts and where it ends. A leg whose line is not known goes by its stops. */
export function tripEnds(plan: TripPlan): [Point | undefined, Point | undefined] {
  const all = plan.legs.flatMap((leg): Point[] => (leg.line.length > 0 ? legLine(leg) : leg.stops));
  return [all[0], all.at(-1)];
}

/** How the map's flat square of the world counts north, from 0 at the equator: half of it up to 85 degrees. */
export const northOf = (lat: number) => Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360)) / (2 * Math.PI);
export const WORLD = 512; // points across at zoom 0
const CLOSEST = 16;

/** Where to look, flat and north up, to fit bounds in a space of width by height points. */
export function fitCamera([w, s, e, n]: [number, number, number, number], width: number, height: number): { center: [number, number]; zoom: number } {
  const [low, high] = [northOf(s), northOf(n)];
  const times = Math.min(Math.max(width, 1) / (((e - w) / 360) * WORLD), Math.max(height, 1) / ((high - low) * WORLD));
  const lat = (Math.atan(Math.exp((low + high) * Math.PI)) * 360) / Math.PI - 90;
  return { center: [(w + e) / 2, lat], zoom: Math.min(Math.log2(times), CLOSEST) };
}

/** "bus:155" → "155", "mrt:EW" → "EW". */
export const rideLabels = (keys: string[]) => keys.map((k) => k.slice(k.indexOf(':') + 1));

/** The result screen's headline. */
export function resultHeadline(e: TripLogEntry): string {
  if (e.ride) return `You rode to ${e.to}`;
  if (lightApp && e.finished) return `You’re at ${e.to}`;
  return e.finished ? `${e.to} reached` : 'You ended the trip early';
}

/** What the result screen ends on. A ride on a bus never taken before is a side quest done. */
export function resultSound(e: TripLogEntry, facts: ResultFacts): Sound | null {
  if (e.ride && facts.firstRides.length > 0) return 'quest';
  return e.finished || e.ride ? 'done' : null;
}

/**
 * Whether the rider's stop became the next one on this leg since `was`. Not for one that already was as they boarded,
 * nor on a ride with no destination.
 */
export function stopIsNext(was: ActiveTrip | null, t: ActiveTrip): boolean {
  if (!was || was.leg !== t.leg || isRide(t) || !isVehicle(t.plan.legs[t.leg])) return false;
  const [then, now] = [was.legs[was.leg], t.legs[t.leg]];
  const beforeLast = t.plan.legs[t.leg].stops.length - 2;
  return then.status === 'riding' && now.status === 'riding' && then.reached < beforeLast && now.reached >= beforeLast;
}

const FIND_STOP_MS = 10_000;

/**
 * Whether "I got off" should wait for the first fix since the app was opened: it says which stop the rider is at,
 * after a ride with the phone locked. Never waits more than 10 s.
 */
export const findingStop = (granted: boolean, lastFixAt: number | null, since: number, now: number): boolean =>
  granted && lastFixAt === null && now - since < FIND_STOP_MS;

/** What the result screen says a trip did. firstRides: the services ridden for the first time, as ride keys. */
export type ResultFacts = { km: number; newStops: number; firstRides: string[] };

/** From every effect of one trip. */
export function resultFacts(effects: TripEffect[]): ResultFacts {
  const awards = legAwards(effects);
  return {
    km: awards.reduce((sum, a) => sum + a.km, 0),
    newStops: awards.reduce((sum, a) => sum + a.newStops.length, 0),
    firstRides: awards.filter((a) => a.firstRide).map((a) => a.rideKey),
  };
}

/** A trip in numbers. minutes: from its start to its end. rides: the bus or train of each part. line, stops: of each, for the map. */
export type RideTotals = {
  minutes: number; stops: number; rides: { mode: TripLeg['mode']; service: string }[]; ways: { line: Point[]; stops: Point[] }[];
};

/** rode: what was boarded and how far it went, as the machine tells it. Works without location, which the XP does not. */
export function rideTotals(plan: TripPlan, rode: { leg: number; reached: number }[], startedAt: number, endedAt: number): RideTotals {
  const parts = rode.map(({ leg, reached }) => ({ leg: plan.legs[leg], reached }));
  return {
    minutes: Math.max(1, Math.round((endedAt - startedAt) / 60_000)),
    stops: parts.reduce((sum, r) => sum + r.reached, 0),
    rides: parts.map(({ leg }) => ({ mode: leg.mode, service: leg.service })),
    ways: parts.flatMap(({ leg, reached }) => {
      const line = lineUntil(leg, leg.stops[reached].km);
      return line.length > 1 ? [{ line, stops: leg.stops.slice(0, reached + 1).map((s) => stopOnLine(leg, s)) }] : [];
    }),
  };
}

const legAwards = (effects: TripEffect[]): LegAward[] => effects.flatMap((e) => (e.type === 'leg' ? [e.award] : []));

/** The part of each leg ridden, with the stops reached, for the result screen's map. */
export function riddenParts(plan: TripPlan, effects: TripEffect[]): { line: Point[]; stops: Point[] }[] {
  // Vehicle legs are ridden, and awarded, in order.
  const awards = legAwards(effects);
  return plan.legs.filter(isVehicle).slice(0, awards.length).flatMap((leg, i) => {
    const line = lineUntil(leg, awards[i].km);
    return line.length > 1 ? [{ line, stops: leg.stops.filter((s) => s.km <= awards[i].km).map((s) => stopOnLine(leg, s)) }] : [];
  });
}

/** Why a trip's XP was not saved, or null when it was. */
export function noXpNote(e: TripLogEntry, sample = false): string | null {
  if (sample) return 'Just a pretend ride, so no XP was saved. The real ones count 😉';
  // Legs ridden before location went off keep their XP.
  if (e.noPoints) return e.points > 0 ? 'Location went off, so part of the trip earned no XP.' : 'Location was off, so this trip earned no XP.';
  return !e.finished && !e.ride && e.points > 0 ? 'Changed your mind? It happens. You keep the XP for the part you rode.' : null;
}
