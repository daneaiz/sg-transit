import type { MaintenanceNotice } from '@transport/shared';
import { lightApp } from './flavour';

/** What to say about maintenance now. id: names it and its stage, so hiding one stage leaves the next to show. */
export type NoticeView = { id: string; on: boolean; title: string; text: string };

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
/** Singapore is 8 hours ahead all year. */
const SG = 8 * 60 * MINUTE;
const EVENING = 18 * 60 * MINUTE;
const MORNING = 6 * 60 * MINUTE;

/** Midnight in Singapore at the start of the day that `at` falls on. */
export const dayStart = (at: number) => Math.floor((at + SG) / DAY) * DAY - SG;

export const hourInSingapore = (at: number) => Math.floor((at - dayStart(at)) / (60 * MINUTE));

/** "12:00 am", in Singapore. The space does not break, so the two stay on one line. */
export function clockText(at: number): string {
  const minutes = Math.floor((at - dayStart(at)) / MINUTE);
  const hour = Math.floor(minutes / 60);
  return `${hour % 12 || 12}:${String(minutes % 60).padStart(2, '0')}\u00a0${hour < 12 ? 'am' : 'pm'}`;
}

export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** The time, with its date when it is a day or more after `since`. */
function endText(until: number, since: number): string {
  if (until - since < DAY) return clockText(until);
  const d = new Date(until + SG);
  return `${clockText(until)}, ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`;
}

/** The first of the notices to show now: from 6 pm the evening before until it ends. null when there is none. */
export function noticeNow(notices: MaintenanceNotice[], now: number): NoticeView | null {
  for (const n of notices) {
    const from = Date.parse(n.from), until = Date.parse(n.until);
    const day = dayStart(from), clock = from - day;
    const evening = day - DAY + EVENING;
    // Written so that a time that cannot be read shows nothing.
    if (!(now >= evening && now < until)) continue;
    if (now >= from) {
      return {
        id: `${n.from}|on`, on: true, title: 'Bus times may be missing',
        text: `LTA maintenance until ${endText(until, now)}. ${lightApp ? 'Trips' : 'Trips and XP'} still work.`,
      };
    }
    // The small hours belong to the night before.
    const when = clock < MORNING ? 'tonight' : now < day ? 'tomorrow' : clock >= EVENING ? 'tonight' : 'today';
    return {
      id: `${n.from}|soon`, on: false, title: `Bus times may be missing ${when}`,
      text: `LTA maintenance, ${clockText(from)} to ${endText(until, from)}.`,
    };
  }
  return null;
}
