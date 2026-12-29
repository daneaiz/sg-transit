import { BADGES, badgeLevel, etaLabel, levelOf, minutesUntil, stations, type Collection, type ServiceRow, type Station } from '@transport/shared';
import { badgeProgress, todo } from './badges';

/** Reads as one line, "1 more trip to earn the Regular sticker": the lead, the name in bold, then the rest. */
export type Goal = { /** The same for as long as it is the same sticker, or XP level, to go for. */ key: string; lead: string; name: string; rest?: string };

/** What to aim for next: the first trip, then whichever badge level is closest, then the next XP level. */
export function nextGoal(c: Collection): Goal {
  const open = BADGES.flatMap((badge) => {
    const progress = badgeProgress(badge, c);
    return progress ? [{ badge, share: progress.share }] : [];
  }).sort((a, b) => b.share - a.share);
  const next = open.find((o) => o.badge.id === 'first') ?? open[0];
  if (next) {
    const level = badgeLevel(next.badge, c.badges) + 1;
    const key = `${next.badge.id}:${level}`;
    return level === 1
      ? { key, lead: `${todo(next.badge, c)} to earn the`, name: next.badge.name, rest: 'sticker' }
      : { key, lead: `${todo(next.badge, c)} to reach`, name: next.badge.name, rest: `level ${level}` };
  }
  const { level, toNext } = levelOf(c.points);
  return { key: `xp:${level + 1}`, lead: `${toNext} XP more to reach`, name: `Level ${level + 1}` };
}

/** What to say about a new level. points: the XP held now. */
export const levelNews = (level: number, points: number): { title: string; text: string } => ({
  title: `Level ${level} reached 🥳`,
  text: `${levelOf(points).toNext} XP to level ${level + 1}!`,
});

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
  /** "Arr" or "5 min". */
  label: string;
};

/** About 16 minutes a km: walking pace, with roads longer than the straight line. */
const WALK_MIN_PER_KM = 16;
const MAX_QUESTS = 8;

/** Buses at the stops nearby never ridden, and reachable on foot in time. Soonest first, each service at one stop. */
export function sideQuests(near: NearStop[], rode: string[], now: number): SideQuest[] {
  const all = near.flatMap((s) => s.rows.filter((r) => r.operating && !rode.includes(`bus:${r.service}`)).flatMap((r) => {
    const bus = r.next
      .map((b) => ({ minutes: minutesUntil(b.eta, now), label: etaLabel(b.eta, now) }))
      .find((b): b is { minutes: number; label: string } => b.minutes !== null && b.minutes >= s.km * WALK_MIN_PER_KM);
    if (!bus) return [];
    return [{
      key: `${s.code}|${r.service}|${r.destination ?? ''}`,
      stop: s.code, stopName: s.name, service: r.service, destination: r.destination, ...bus,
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
  const side = looking ? 'Looking' : !located ? 'Needs location' : count > 0 ? `${count} nearby`
    : unavailable ? "Can't check buses right now" : 'None nearby';
  return { side, empty };
}

/** A count for a tight space: 5,212 is 5.2K. Cut short rather than rounded up, so it never says more than is there. */
export const shortCount = (n: number) => (n < 1000 ? String(n) : `${Math.floor(n / 100) / 10}K`);
