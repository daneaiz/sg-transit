import type { TripPlan } from '@transport/shared';
import { clockText } from './notice';

/** When a trip gets there: "9:58am". Leaving when it says to, or now once that has gone by. */
export const arriveBy = (plan: TripPlan, now: number): string =>
  clockText(Math.max(plan.leaveAt ?? now, now) + plan.minutes * 60_000).replace('\u00a0', '');

/** "6 min walking", or null when there is none. */
export const walking = (plan: TripPlan): string | null => (plan.walkMinutes > 0 ? `${plan.walkMinutes} min walking` : null);

/** "6 min walking, 1 change". */
export const walkAndChanges = (plan: TripPlan): string =>
  [walking(plan), plan.changes === 0 ? 'no changes' : `${plan.changes} change${plan.changes === 1 ? '' : 's'}`].filter(Boolean).join(', ');
