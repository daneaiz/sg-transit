import {
  bearingAt, canAdvance, isGoodFix, legAward, lineColor, POINTS, seenKey, theme, timeIndex,
  isRide, type ActiveTrip, type Collection, type Fix, type TripLogEntry, type LegAward, type TripEffect, type TripLeg, type TripPlan,
} from '@transport/shared';
import type { LocationState } from './tripLocation';

// What the riding and result screens show, worked out from the trip. Pure, so it can be tested without a phone.

export type RideSummary = {
  nextLabel: string; nextName: string; kmSoFar: number; pointsSoFar: number; underground: boolean;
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

  const km = t.plan.legs.reduce(
    (sum, l, i) => sum + (isVehicle(l) && t.legs[i].status !== 'waiting' ? l.stops[t.legs[i].reached].km : 0), 0);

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
    nextLabel, nextName, kmSoFar: Math.round(km * 10) / 10, pointsSoFar: points,
    underground: riding && leg.mode === 'mrt', boardText, boardEnabled: boardText !== null && boardingReady,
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
 */
export function boardingGate(o: {
  location: LocationState; waiting: boolean; evidence?: { kind: 'moving' | 'underground'; at: number };
  lastFixAt: number | null; since: number; now: number; movingUnproven?: boolean;
}): BoardingGate {
  if (o.evidence) return { noFixes: false, ready: true, evidence: o.evidence.kind, at: o.evidence.at };
  const noFixes = o.location === 'granted' && o.waiting && noFixFallback(o.lastFixAt, o.since, o.now);
  const ready = o.location === 'granted' ? noFixes || o.movingUnproven === true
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

/** The gate for the vehicle leg after the walk under way has found evidence: the walk is over (endWalk). */
export const walkOver = (t: ActiveTrip, gateLeg: number | null, evidence: unknown): boolean =>
  evidence !== undefined && gateLeg === t.leg + 1 && !isVehicle(t.plan.legs[t.leg]) && t.legs[t.leg].status === 'riding';

/** Whether to say "Turn on location to earn points": the trip earns nothing, or location is off or imprecise. */
export const earnsNothing = (t: ActiveTrip, location: LocationState): boolean =>
  t.noPoints || location === 'ask' || location === 'denied' || location === 'imprecise';

export const boardHint = (leg: TripLeg) =>
  `Activates once the ${leg.mode === 'bus' ? 'bus' : 'train'} starts moving`;

export const advanceLabel = (leg: TripLeg) => `I'm at the next ${leg.mode === 'bus' ? 'stop' : 'station'}`;

export const UNDERGROUND_NOTE = 'Underground: your position is estimated from time since boarding.';

/** Which ride buttons apply now: the same rules the trip machine uses. */
export function rideButtons(t: ActiveTrip, now: number): { canNext: boolean; showMyStop: boolean; riding: boolean } {
  const leg = t.plan.legs[t.leg], s = t.legs[t.leg];
  if (!isVehicle(leg) || s.status !== 'riding') return { canNext: false, showMyStop: false, riding: false };
  const last = leg.stops.length - 1;
  if (isRide(t)) return { canNext: canAdvance(s.reached, timeIndex(leg, s.startedAt!, now), last - 1), showMyStop: false, riding: true };
  return {
    canNext: canAdvance(s.reached, timeIndex(leg, s.startedAt!, now), last - 1),
    showMyStop: s.reached + 1 >= last,
    riding: true,
  };
}

export type TimelineStop = { name: string; passed: boolean; current: boolean; isNew: boolean };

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
    return { name: stop.name, passed: i < s.reached, current: i === s.reached, isNew };
  });
}

/** How far along the current leg the rider is, for the map marker. */
export function currentKm(t: ActiveTrip, now: number): number {
  const leg = t.plan.legs[t.leg], s = t.legs[t.leg];
  if (s.status === 'waiting') return 0;
  if (!isVehicle(leg)) {
    const share = (now - s.startedAt!) / (Math.max(leg.minutes, 1) * 60_000);
    return Math.min(Math.max(share, 0), 1) * leg.km;
  }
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

const WALK_COLOR = theme.light.mute;

export function tripLinesGeoJSON(
  plan: TripPlan,
): GeoJSON.FeatureCollection<GeoJSON.LineString, { kind: TripLeg['mode']; color: string }> {
  return {
    type: 'FeatureCollection',
    features: plan.legs.map((leg) => ({
      type: 'Feature',
      // GeoJSON order is [lng, lat]
      geometry: { type: 'LineString', coordinates: leg.line.map(([lat, lng]) => [lng, lat]) },
      properties: {
        kind: leg.mode,
        color: leg.mode === 'bus' ? theme.route : leg.mode === 'mrt' ? lineColor(leg.service) : WALK_COLOR,
      },
    })),
  };
}

export function tripStopsGeoJSON(plan: TripPlan): GeoJSON.FeatureCollection<GeoJSON.Point> {
  return {
    type: 'FeatureCollection',
    features: plan.legs.filter(isVehicle).flatMap((leg) => leg.stops.map((s) => ({
      type: 'Feature' as const,
      geometry: { type: 'Point' as const, coordinates: [s.lng, s.lat] },
      properties: {},
    }))),
  };
}

/** [west, south, east, north] around the leg's line and stops. */
export function legBounds(leg: TripLeg): [number, number, number, number] {
  const points = [...leg.line, ...leg.stops.map((s): [number, number] => [s.lat, s.lng])];
  const lats = points.map(([lat]) => lat), lngs = points.map(([, lng]) => lng);
  return [Math.min(...lngs), Math.min(...lats), Math.max(...lngs), Math.max(...lats)];
}

/** "bus:155" → "155", "mrt:EW" → "EW". */
export const rideLabels = (keys: string[]) => keys.map((k) => k.slice(k.indexOf(':') + 1));

const andList = (items: string[]) =>
  items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;

/** The result screen's headline. */
export function resultHeadline(e: TripLogEntry): string {
  if (e.ride) return `You rode bus ${rideLabels(e.legs).join(', ')} to ${e.to}`;
  return e.finished ? `You made it to ${e.to}` : 'You ended the trip early';
}

const FIND_STOP_MS = 10_000;

/**
 * Whether "I got off" should wait for the first fix since the app was opened: it says which stop the rider is at,
 * after a ride with the phone locked. Never waits more than 10 s.
 */
export const findingStop = (granted: boolean, lastFixAt: number | null, since: number, now: number): boolean =>
  granted && lastFixAt === null && now - since < FIND_STOP_MS;

export type ResultRow = { label: string; points: number };

/** The result screen's total. A sample trip's points were never saved, so it says they would have been earned. */
export const resultTotalLabel = (points: number, sample = false) =>
  sample ? `Would have earned ${points} points` : `${points} points`;

/**
 * The result screen's breakdown, from every effect of one trip. Rows worth nothing are left out.
 * sample: the trip was a sample, whose points were never saved.
 */
export function resultRows(effects: TripEffect[], sample = false): ResultRow[] {
  const awards = effects.flatMap((e) => (e.type === 'leg' ? [e.award] : []));
  const close = effects.flatMap((e) => (e.type === 'close' ? [e] : []))[0];

  const distance = (mode: LegAward['mode'], name: string): ResultRow => {
    const legs = awards.filter((a) => a.mode === mode);
    const km = legs.reduce((sum, a) => sum + a.km, 0);
    return { label: `${km.toFixed(1)} km by ${name}`, points: legs.reduce((sum, a) => sum + a.distancePoints, 0) };
  };
  const newStops = awards.reduce((sum, a) => sum + a.newStops.length, 0);
  const firstRides = awards.filter((a) => a.firstRide).map((a) => a.rideKey);
  const changes = awards.filter((a) => a.change).length;

  const rows = [
    distance('bus', 'bus'),
    distance('mrt', 'MRT'),
    {
      label: newStops === 1 ? '1 new stop or station' : `${newStops} new stops and stations`,
      points: newStops * POINTS.newStop,
    },
    { label: `First ride on ${andList(rideLabels(firstRides))}`, points: firstRides.length * POINTS.firstRide },
    { label: `${changes} smooth change${changes === 1 ? '' : 's'}`, points: changes * POINTS.change },
    { label: 'Finished the whole trip', points: close?.finishBonus ? POINTS.finish : 0 },
  ].filter((row) => row.points > 0);

  // Legs ridden before location went off keep their points; this row stands for the rest.
  if (close?.entry.noPoints) rows.push({ label: 'No points: location was off', points: 0 });
  if (sample) rows.push({ label: 'Sample trip: no points saved', points: 0 });
  return rows;
}
