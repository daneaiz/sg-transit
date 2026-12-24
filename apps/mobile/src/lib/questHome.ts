import { BADGES, levelOf, minutesUntil, stations, type Collection, type ServiceRow, type Station } from '@transport/shared';

export type Goal = { title: string; detail: string; /** 0 to 1, or null when it is one step. */ progress: number | null };

const plural = (n: number, noun: string) => `${n} more ${noun}${n === 1 ? '' : 's'}`;

/** What to aim for next: the first trip, then whichever unearned badge is closest, then the next level. */
export function nextGoal(c: Collection): Goal {
  // As for badges: trips that earned no points do not count.
  const finished = c.trips.filter((t) => t.finished && !t.noPoints).length;
  const left = BADGES.filter((b) => !c.badges.includes(b.id));
  const has = (id: string) => left.some((b) => b.id === id);
  if (has('first')) {
    return { title: 'Light up your first stops', detail: 'Finish a trip to earn your first badge', progress: null };
  }
  const counted = [
    { id: 'explore', at: c.seen.length / 25, detail: plural(Math.ceil(25 - c.seen.length), 'stop') },
    { id: 'km50', at: c.km / 50, detail: `${(50 - c.km).toFixed(1)} km to go` },
    { id: 'regular', at: finished / 5, detail: plural(5 - finished, 'trip') },
  ].filter((g) => has(g.id) && g.at < 1).sort((a, b) => b.at - a.at);
  const name = (id: string) => `Next badge: ${BADGES.find((b) => b.id === id)!.name}`;
  if (counted.length > 0) return { title: name(counted[0].id), detail: counted[0].detail, progress: counted[0].at };
  if (left.length > 0) return { title: name(left[0].id), detail: left[0].how, progress: null };
  const { level, toNext } = levelOf(c.points);
  return { title: `Reach level ${level + 1}`, detail: `${toNext} points to go`, progress: null };
}

/** Codes of the bus stops collected. */
export function litStops(c: Collection): Set<string> {
  return new Set(c.seen.filter((k) => k.startsWith('bus:')).map((k) => k.slice(4)));
}

/** The stations collected, with where they are. One missing from the station list is left out. */
export function litStations(c: Collection): Station[] {
  const names = new Set(c.seen.filter((k) => k.startsWith('mrt:')).map((k) => k.slice(4)));
  return stations.filter((s) => names.has(s.name));
}

export type NearStop = { code: string; name: string; km: number; rows: ServiceRow[] };
export type QuestBus = {
  key: string; stop: string; stopName: string; service: string; destination?: string; minutes: number; pinned: boolean; isNew: boolean;
};

/** About 16 minutes a km: walking pace, with roads longer than the straight line. */
const WALK_MIN_PER_KM = 16;
const MAX_BUSES = 8;

/**
 * Buses worth a look at the stops nearby: pinned ones, then ones never ridden that can still be reached on foot.
 * Each group is soonest first, and a new service is offered at one stop only.
 */
export function questBuses(
  near: NearStop[], rode: string[], isPinned: (stop: NearStop, row: ServiceRow) => boolean, now: number,
): QuestBus[] {
  const all = near.flatMap((s) => s.rows.filter((r) => r.operating).flatMap((r) => {
    const pinned = isPinned(s, r);
    const isNew = !rode.includes(`bus:${r.service}`);
    if (!pinned && !isNew) return [];
    const minutes = r.next
      .map((b) => minutesUntil(b.eta, now))
      .find((m) => m !== null && (pinned || m >= s.km * WALK_MIN_PER_KM));
    if (minutes === undefined || minutes === null) return [];
    return [{
      key: `${s.code}|${r.service}|${r.destination ?? ''}`,
      stop: s.code, stopName: s.name, service: r.service, destination: r.destination, minutes, pinned, isNew,
    }];
  })).sort((a, b) => Number(b.pinned) - Number(a.pinned) || a.minutes - b.minutes);
  const offered = new Set<string>();
  return all.filter((b) => {
    if (!b.pinned && offered.has(b.service)) return false;
    offered.add(b.service);
    return true;
  }).slice(0, MAX_BUSES);
}
