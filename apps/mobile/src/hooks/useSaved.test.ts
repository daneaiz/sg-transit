import type { TripPlan } from '@transport/shared';

jest.mock('@react-native-async-storage/async-storage', () => {
  const kept = new Map<string, string>();
  return { __esModule: true, default: { getItem: async (k: string) => kept.get(k) ?? null, setItem: async (k: string, v: string) => void kept.set(k, v) } };
});

import { newTrip } from '../lib/savedThings';
import { questStore } from './useQuest';
import { savedPlaces, savedTrips, togglePlace, toggleTrip } from './useSaved';

const place = { building: 'JEWEL', address: 'RD', postcode: '', lat: 1.32, lng: 103.9 };
const stop = (code: string, lat: number, km: number) => ({ code, name: code, lat, lng: 103.9, km });
const plan: TripPlan = {
  minutes: 5, walkMinutes: 0, changes: 0,
  legs: [{ mode: 'bus', service: '43', towards: 'B', minutes: 5, km: 2.2, line: [[1.3, 103.9], [1.32, 103.9]], stops: [stop('A', 1.3, 0), stop('B', 1.32, 2.2)] }],
};

async function ride(end: 'myStop' | 'endHere') {
  const now = Date.now();
  await questStore.start(plan, 'Jewel', now);
  await questStore.dispatch({ type: 'board', at: now, evidence: 'moving' });
  await questStore.dispatch({ type: end, now: now + 300_000 });
  await savedPlaces.update((l) => l);
}

it('marks a saved place, and takes out the trip planned for today, once the trip there is finished', async () => {
  await togglePlace(place);
  await toggleTrip(newTrip(null, place, Date.now(), plan));
  await ride('endHere');
  expect(savedPlaces.get()[0].visited).toBeUndefined();
  expect(savedTrips.get()).toHaveLength(1);
  await ride('myStop');
  expect(savedPlaces.get()[0].visited?.by).toBe('trip');
  expect(savedTrips.get()).toHaveLength(0);
});
