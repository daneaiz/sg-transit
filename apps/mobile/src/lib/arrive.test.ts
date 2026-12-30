import type { TripPlan } from '@transport/shared';
import { arriveBy, walkAndChanges, walking } from './arrive';

const NOW = Date.parse('2026-12-30T09:41:00+08:00');
const plan = (more: Partial<TripPlan> = {}): TripPlan => ({ minutes: 17, walkMinutes: 6, changes: 1, legs: [], ...more });

it('says when a trip gets there', () => {
  expect(arriveBy(plan(), NOW)).toBe('9:58am');
  expect(arriveBy(plan({ minutes: 200 }), NOW)).toBe('1:01pm');
  // One that leaves in ten minutes, and one that should have been left for by now.
  expect(arriveBy(plan({ leaveAt: NOW + 600_000 }), NOW)).toBe('10:08am');
  expect(arriveBy(plan({ leaveAt: NOW - 600_000 }), NOW)).toBe('9:58am');
});

it('says how much of it is walking', () => {
  expect(walkAndChanges(plan())).toBe('6 min walking, 1 change');
  expect(walkAndChanges(plan({ changes: 2 }))).toBe('6 min walking, 2 changes');
  expect(walkAndChanges(plan({ changes: 0, walkMinutes: 0 }))).toBe('no changes');
  expect(walking(plan({ walkMinutes: 0 }))).toBeNull();
});
