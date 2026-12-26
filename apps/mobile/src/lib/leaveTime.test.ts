import { dayAndTime, dayPassed, daysAhead, earliest, firstTime, leaveText, shortDate, stepTime, timeOn } from './leaveTime';

const at = (iso: string) => Date.parse(`${iso}+08:00`);
const now = at('2026-12-26T14:07:00');
const [today, tomorrow] = daysAhead(now);

it('offers two weeks of days', () => {
  const days = daysAhead(now);
  expect(days).toHaveLength(14);
  expect(days.slice(0, 4).map((d) => d.label)).toEqual(['Today', 'Tomorrow', 'Mon 28', 'Tue 29']);
  expect(today.start).toBe(at('2026-12-26T00:00:00'));
});

it('leaves out today when it is nearly over', () => {
  expect(daysAhead(at('2026-12-26T23:50:00'))[0].label).toBe('Tomorrow');
  expect(daysAhead(at('2026-12-26T23:40:00'))[0].label).toBe('Today');
});

it('offers only times that can still be made', () => {
  expect(earliest(today.start, now)).toBe(14 * 60 + 15);
  expect(firstTime(today.start, now)).toBe(14 * 60 + 15);
  expect(firstTime(tomorrow.start, now)).toBe(9 * 60);
  expect(stepTime(14 * 60 + 15, -1, today.start, now)).toBe(14 * 60 + 15);
  expect(stepTime(0, -1, tomorrow.start, now)).toBe(0);
  expect(stepTime(23 * 60 + 45, 1, tomorrow.start, now)).toBe(23 * 60 + 45);
  expect(stepTime(9 * 60, 1, tomorrow.start, now)).toBe(9 * 60 + 15);
});

it("steps from a trip's own time to the quarter hours around it", () => {
  const { day, minutes } = dayAndTime(at('2026-12-27T05:56:11'));
  expect([day, minutes]).toEqual([at('2026-12-27T00:00:00'), 5 * 60 + 56]);
  expect(stepTime(minutes, 1, day, now)).toBe(6 * 60);
  expect(stepTime(minutes, -1, day, now)).toBe(5 * 60 + 45);
});

it('says when to leave', () => {
  expect(leaveText(timeOn(tomorrow.start, 570), now)).toBe('Tomorrow, leave 9:30\u00a0am');
  expect(leaveText(at('2026-12-31T19:00:00'), now)).toBe('Thu 31 Dec, leave 7:00\u00a0pm');
  expect(shortDate(at('2026-12-20T00:30:00'))).toBe('20 Dec');
});

it('passes only once the day is over', () => {
  expect(dayPassed(at('2026-12-26T08:00:00'), now)).toBe(false);
  expect(dayPassed(at('2026-12-25T23:59:00'), now)).toBe(true);
});
