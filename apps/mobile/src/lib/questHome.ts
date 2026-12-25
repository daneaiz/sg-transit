import { BADGES, levelOf, minutesUntil, stations, type Collection, type ServiceRow, type Station } from '@transport/shared';

/** Reads as one line, "1 more trip to earn the Regular badge": the lead, the name in bold, then the rest. */
export type Goal = { lead: string; name: string; rest?: string };

const plural = (n: number, noun: string) => `${n} more ${noun}${n === 1 ? '' : 's'}`;
// As for badges: trips that earned no points do not count.
const finishedTrips = (c: Collection) => c.trips.filter((t) => t.finished && !t.noPoints).length;
const kmLeft = (c: Collection) => (50 - c.km).toFixed(1);

/** What to aim for next: the first trip, then whichever unearned badge is closest, then the next level. */
export function nextGoal(c: Collection): Goal {
  const finished = finishedTrips(c);
  const left = BADGES.filter((b) => !c.badges.includes(b.id));
  const goal = (id: string, todo?: string) => {
    const badge = BADGES.find((b) => b.id === id)!;
    return { lead: `${todo ?? badge.how} to earn the`, name: badge.name, rest: 'badge' };
  };
  if (left.some((b) => b.id === 'first')) return goal('first');
  const counted = [
    { id: 'explore', at: c.seen.length / 25, todo: plural(25 - c.seen.length, 'stop') },
    { id: 'km50', at: c.km / 50, todo: `${kmLeft(c)} km more` },
    { id: 'regular', at: finished / 5, todo: plural(5 - finished, 'trip') },
  ].filter((g) => left.some((b) => b.id === g.id) && g.at < 1).sort((a, b) => b.at - a.at);
  if (counted.length > 0) return goal(counted[0].id, counted[0].todo);
  if (left.length > 0) return goal(left[0].id);
  const { level, toNext } = levelOf(c.points);
  return { lead: `${toNext} XP more to reach`, name: `Level ${level + 1}` };
}

const DID: Record<string, string> = {
  first: 'You finished your first trip.',
  explore: 'You collected 25 stops and stations.',
  line: 'You rode an MRT line.',
  both: 'You finished a trip using both a bus and the MRT.',
  km50: 'You rode 50 km in total.',
  regular: 'You finished 5 trips.',
};

/** What to say about badges just earned; null when there are none. */
export function badgeNews(ids: string[]): { title: string; text: string } | null {
  const earned = BADGES.filter((b) => ids.includes(b.id));
  if (earned.length === 0) return null;
  if (earned.length === 1) return { title: `${earned[0].name} badge earned`, text: DID[earned[0].id] ?? earned[0].how };
  return { title: `${earned.length} badges earned`, text: earned.map((b) => b.name).join(', ') };
}

/** What the last trip earned that is worth a message: ids of its badges, and the level it reached, if a new one. */
export type Earned = { badges: string[]; level?: number };

/** What to say about it: a new level first, with any badges below. points: the XP held now. Null for nothing. */
export function earnedNews({ badges, level }: Earned, points: number): { title: string; text: string } | null {
  const badge = badgeNews(badges);
  if (level === undefined) return badge;
  return {
    title: `Level ${level} reached`,
    text: badge?.title ?? `${levelOf(points).toNext} XP to level ${level + 1}.`,
  };
}

/** How far along a badge that takes counting is; null for one earned in a single step. */
export function badgeProgress(id: string, c: Collection): { share: number; text: string } | null {
  const trips = finishedTrips(c);
  switch (id) {
    case 'explore': return { share: Math.min(c.seen.length / 25, 1), text: `${c.seen.length} done, ${25 - c.seen.length} to go` };
    case 'km50': return { share: Math.min(c.km / 50, 1), text: `${c.km.toFixed(1)} km done, ${kmLeft(c)} km to go` };
    case 'regular': return { share: Math.min(trips / 5, 1), text: `${trips} done, ${5 - trips} to go` };
    default: return null;
  }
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
export type SideQuest = {
  key: string; stop: string; stopName: string; service: string; destination?: string; minutes: number;
};

/** About 16 minutes a km: walking pace, with roads longer than the straight line. */
const WALK_MIN_PER_KM = 16;
const MAX_QUESTS = 8;

/** Buses at the stops nearby never ridden, and reachable on foot in time. Soonest first, each service at one stop. */
export function sideQuests(near: NearStop[], rode: string[], now: number): SideQuest[] {
  const all = near.flatMap((s) => s.rows.filter((r) => r.operating && !rode.includes(`bus:${r.service}`)).flatMap((r) => {
    const minutes = r.next
      .map((b) => minutesUntil(b.eta, now))
      .find((m) => m !== null && m >= s.km * WALK_MIN_PER_KM);
    if (minutes === undefined || minutes === null) return [];
    return [{
      key: `${s.code}|${r.service}|${r.destination ?? ''}`,
      stop: s.code, stopName: s.name, service: r.service, destination: r.destination, minutes,
    }];
  })).sort((a, b) => a.minutes - b.minutes);
  const offered = new Set<string>();
  return all.filter((q) => {
    if (offered.has(q.service)) return false;
    offered.add(q.service);
    return true;
  }).slice(0, MAX_QUESTS);
}

/** What to say beside Side quests, and in its drawer when it is empty. */
export function sideQuestNotes({ count, looking, located, unavailable }: {
  count: number; looking: boolean;
  /** The phone's position is known. */
  located: boolean;
  /** Bus times could not be had at any stop nearby. */
  unavailable: boolean;
}): { side: string; empty: string } {
  const empty = !located ? 'Turn on location to find buses near you.'
    : unavailable ? "Can't check buses right now. Try again in a few minutes."
      : 'No new buses nearby right now. Check back in a few minutes.';
  const side = looking ? 'Looking…' : !located ? 'Needs location' : count > 0 ? `${count} nearby`
    : unavailable ? "Can't check buses right now" : 'None nearby';
  return { side, empty };
}

/** A count for a tight space: 5,212 is 5.2K. Cut short rather than rounded up, so it never says more than is there. */
export const shortCount = (n: number) => (n < 1000 ? String(n) : `${Math.floor(n / 100) / 10}K`);
