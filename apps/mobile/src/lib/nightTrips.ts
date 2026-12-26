import { dayStart, hourInSingapore } from './notice';

// What to say when nothing runs now, and the first trips are hours away.

/** Which day the first trips are, seen from now. */
export type FirstDay = 'today' | 'tomorrow';

export const firstDay = (leaveAt: number, now: number): FirstDay => (dayStart(leaveAt) > dayStart(now) ? 'tomorrow' : 'today');

/** leaveAt: when the first trip leaves. */
export function nightWords(to: string, leaveAt: number, now: number): { title: string; text: string } {
  const hour = hourInSingapore(now);
  const when = firstDay(leaveAt, now) === 'tomorrow' ? 'tomorrow' : hourInSingapore(leaveAt) < 12 ? 'this morning' : 'today';
  const first = `First trips ${when}:`;
  if (hour >= 20 || hour < 4) return { title: "That's a wrap for tonight 🌙", text: `No more buses or trains to ${to}. ${first}` };
  if (hour < 7) return { title: "You're up before the buses 🌅", text: `Nothing goes to ${to} just yet. ${first}` };
  return { title: 'Nothing running right now', text: `No buses or trains to ${to} at this hour. ${first}` };
}
