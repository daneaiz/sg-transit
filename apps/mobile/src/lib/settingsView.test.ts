import { emptyCollection, type TripLogEntry } from '@transport/shared';
import { losses } from './settingsView';

const trip: TripLogEntry = { at: 0, to: '', legs: [], km: 1, points: 1, finished: true, noPoints: false };

it('says what would be lost, leaving out what there is none of', () => {
  expect(losses(emptyCollection())).toBeNull();
  expect(losses({ ...emptyCollection(), points: 1780, badges: ['first', 'km50', 'km50:2'], trips: [trip, trip] }))
    .toBe('1,780 XP, 3 stickers and 2 trips');
  expect(losses({ ...emptyCollection(), points: 5, trips: [trip] })).toBe('5 XP and 1 trip');
  expect(losses({ ...emptyCollection(), seen: ['bus:1'] })).toBe('1 stop');
});
