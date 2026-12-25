import { BADGES, badgeLevel, levelOf, minutesUntil, stations, type Collection, type ServiceRow, type Station } from '@transport/shared';
import { badgeProgress, badgeTitle, CHEERS, earnedBadges, todo } from './badges';

/** Reads as one line, "1 more trip to earn the Regular sticker": the lead, the name in bold, then the rest. */
export type Goal = { lead: string; name: string; rest?: string };

/** What to aim for next: the first trip, then whichever badge level is closest, then the next XP level. */
export function nextGoal(c: Collection): Goal {
  const open = BADGES.flatMap((badge) => {
    const progress = badgeProgress(badge, c);
    return progress ? [{ badge, share: progress.share }] : [];
  }).sort((a, b) => b.share - a.share);
  const next = open.find((o) => o.badge.id === 'first') ?? open[0];
  if (next) {
    const level = badgeLevel(next.badge, c.badges) + 1;
    return level === 1
      ? { lead: `${todo(next.badge, c)} to earn the`, name: next.badge.name, rest: 'sticker' }
      : { lead: `${todo(next.badge, c)} to reach`, name: next.badge.name, rest: `level ${level}` };
  }
  const { level, toNext } = levelOf(c.points);
  return { lead: `${toNext} XP more to reach`, name: `Level ${level + 1}` };
}

/** What to say about badges just earned; null when there are none. */
export function badgeNews(keys: string[]): { title: string; text: string } | null {
  const earned = earnedBadges(keys);
  if (earned.length === 0) return null;
  if (earned.length > 1) return { title: `${earned.length} stickers earned`, text: earned.map((e) => e.badge.name).join(', ') };
  const [{ badge, level }] = earned;
  return { title: badgeTitle(badge, level), text: CHEERS[badge.id][level - 1] };
}

/** What the last trip earned that is worth a message: the keys of its badges, and the level it reached, if a new one. */
export type Earned = { badges: string[]; level?: number };

/** What to say about it: a new level first, with any badges below. points: the XP held now. Null for nothing. */
export function earnedNews({ badges, level }: Earned, points: number): { title: string; text: string } | null {
  const badge = badgeNews(badges);
  if (level === undefined) return badge;
  return {
    title: `Level ${level} reached 🥳`,
    text: badge?.title ?? `${levelOf(points).toNext} XP to level ${level + 1}!`,
  };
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
    : unavailable ? "Can't check buses right now. It's not you, it's us. Try again in a few minutes."
      : 'No new buses nearby right now. Grab a kopi ☕ and check back in a few minutes.';
  const side = looking ? 'Looking…' : !located ? 'Needs location' : count > 0 ? `${count} nearby`
    : unavailable ? "Can't check buses right now" : 'None nearby';
  return { side, empty };
}

/** A count for a tight space: 5,212 is 5.2K. Cut short rather than rounded up, so it never says more than is there. */
export const shortCount = (n: number) => (n < 1000 ? String(n) : `${Math.floor(n / 100) / 10}K`);
