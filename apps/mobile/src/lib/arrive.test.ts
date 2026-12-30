import type { TripPlan } from '@transport/shared';
import { arriveBy, arriveWords, walkAndChanges, walking } from './arrive';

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

it('says what the time of arrival depends on', () => {
  expect(arriveWords(plan(), NOW)).toEqual(['Arrive 9:58am', 'if you leave now,\n6 min walking']);
  expect(arriveWords(plan({ walkMinutes: 0 }), NOW)).toEqual(['Arrive 9:58am', 'if you leave now']);
  // One to leave for later says so elsewhere.
  expect(arriveWords(plan({ leaveAt: NOW + 600_000 }), NOW)).toEqual(['Arrive 10:08am', '6 min walking']);
});
