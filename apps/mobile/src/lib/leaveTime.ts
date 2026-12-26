import { clockText, dayStart, MONTHS } from './notice';

// Days and times to leave, all in Singapore, whatever the phone is set to.

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
const SG = 8 * 60 * MINUTE;
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** Minutes between the times offered. */
const STEP = 15;
const LAST = 24 * 60 - STEP;
/** The time first offered on a day to come: 9:00 am. */
const MORNING = 9 * 60;
/** Days offered, today included. */
const AHEAD = 14;

export type Day = { start: number; label: string };

const daysFrom = (now: number, at: number) => Math.round((dayStart(at) - dayStart(now)) / DAY);
const date = (at: number) => new Date(at + SG);

/** "26 Dec". */
export const shortDate = (at: number) => `${date(at).getUTCDate()} ${MONTHS[date(at).getUTCMonth()]}`;

/** The earliest time on offer that day, in minutes after midnight. */
export const earliest = (start: number, now: number) =>
  (start > now ? 0 : Math.ceil((now - start) / MINUTE / STEP) * STEP);

/** The days to choose from: "Today", "Tomorrow", "Mon 28". Today is left out once it has no times left. */
export function daysAhead(now: number): Day[] {
  const today = dayStart(now);
  return Array.from({ length: AHEAD }, (_, i) => {
    const start = today + i * DAY;
    const d = date(start);
    return { start, label: i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : `${DAYS[d.getUTCDay()]} ${d.getUTCDate()}` };
  }).filter((d) => earliest(d.start, now) <= LAST);
}

/** The time to offer first: soon today, the morning on any other day. */
export const firstTime = (start: number, now: number) => (start > now ? MORNING : earliest(start, now));

/** One step earlier or later, kept to times that can still be made. From between two steps, to the nearer one that way. */
export const stepTime = (minutes: number, by: 1 | -1, start: number, now: number) =>
  Math.min(LAST, Math.max(earliest(start, now), ((by === 1 ? Math.floor(minutes / STEP) : Math.ceil(minutes / STEP)) + by) * STEP));

/** Its day, and its minutes after midnight. */
export const dayAndTime = (at: number) => ({ day: dayStart(at), minutes: Math.floor((at - dayStart(at)) / MINUTE) });

export const timeOn = (start: number, minutes: number) => start + minutes * MINUTE;

/** "Tomorrow, leave 9:30 am". */
export function leaveText(at: number, now: number): string {
  const n = daysFrom(now, at);
  const day = n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : `${DAYS[date(at).getUTCDay()]} ${shortDate(at)}`;
  return `${day}, leave ${clockText(at)}`;
}

/** Its day is over. */
export const dayPassed = (at: number, now: number) => daysFrom(now, at) < 0;
