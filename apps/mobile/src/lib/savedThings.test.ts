import { busRoutes, findStop, stops, type PlaceResult, type TripPlan } from '@transport/shared';
import {
  busKey, byDay, byVisit, catchLine, isSavedPlace, isSavedTrip, newTrip, placeKey, restored, ticked, toggled, tooFar, visitedByTrip, whereToCatch, withoutMade,
  type SavedPlace,
} from './savedThings';

const place = (building: string, lat = 1.3): PlaceResult => ({ building, address: `${building} RD`, postcode: '', lat, lng: 103.8 });
const plan: TripPlan = {
  minutes: 10, walkMinutes: 0, changes: 0,
  legs: [{ mode: 'bus', service: '43', towards: 'X', minutes: 10, km: 2, line: [[1, 2]], stops: [] }],
};
const at = (iso: string) => Date.parse(`${iso}+08:00`);
const now = at('2026-12-26T14:00:00');
const jewel = place('JEWEL');
const end = { lat: 1.301, lng: 103.8 };

it('adds first, takes out, and puts back in place', () => {
  const [a, b, c] = ['1', '2', '3'].map((service) => ({ service, end: 'x', stop: 'y' }));
  expect(toggled([b], a, busKey)).toEqual([a, b]);
  // Saved at another stop, it is the same bus.
  expect(toggled([a, b], { ...a, stop: 'z' }, busKey)).toEqual([b]);
  expect(restored([a, c], b, 1, busKey)).toEqual([a, b, c]);
  expect(restored([a, b], b, 0, busKey)).toEqual([a, b]);
});

it('keeps a trip without its map lines, and reads it back', () => {
  const t = newTrip(null, jewel, now, plan);
  expect(t.plan.legs[0].line).toEqual([]);
  expect(isSavedTrip(JSON.parse(JSON.stringify(t)))).toBe(true);
  expect(isSavedTrip({ to: jewel })).toBe(false);
});

it('lists trips by day, and lets one that was missed be taken any day', () => {
  const trip = (name: string, leaveAt: number | null) => newTrip(null, place(name), leaveAt, plan);
  const missed = trip('MISSED', at('2026-12-25T09:00:00'));
  const later = trip('LATER', at('2026-12-31T09:00:00'));
  const earlierToday = trip('TODAY', at('2026-12-26T09:00:00'));
  const any = trip('ANY', null);
  expect(byDay([later, missed, any, earlierToday], now)).toEqual({ coming: [earlierToday, later], anyDay: [missed, any] });
});

it('finds the closest stop on the way of a bus, never its last', () => {
  const { stops: codes } = busRoutes['43'][0];
  const bus = { service: '43', end: codes.at(-1)!, stop: codes[0] };
  expect(whereToCatch(bus, null)?.stop.code).toBe(codes[0]);
  const mid = findStop(stops, codes[10])!;
  expect(whereToCatch(bus, mid)).toEqual({ stop: mid, km: 0 });
  expect(whereToCatch(bus, findStop(stops, bus.end)!)?.stop.code).not.toBe(bus.end);
  expect(whereToCatch({ ...bus, service: 'gone' }, mid)?.stop.code).toBe(codes[0]);
});

it('names the stop of a saved bus, unless it is over 1 km away', () => {
  const stop = stops[0];
  expect(catchLine({ stop, km: 0.095 })).toBe(`${stop.name}, 95 m`);
  expect(catchLine({ stop, km: 1 })).toBe(`${stop.name}, 1.0 km`);
  expect(catchLine({ stop, km: 1.6 })).toBe('Bus stop too far away, 1.6 km');
  expect(catchLine({ stop })).toBe(stop.name);
  expect(catchLine(null)).toBe('Stop not found');
  expect([{ stop, km: 1 }, { stop, km: 1.6 }, { stop }, null].map(tooFar)).toEqual([false, true, false, false]);
});

it('marks a place once a trip there is finished, not one of the same name elsewhere', () => {
  const list: SavedPlace[] = [{ place: jewel }, { place: place('OTHER') }];
  expect(visitedByTrip(list, { to: 'Jewel', end }, now)[0].visited).toEqual({ at: now, by: 'trip' });
  expect(visitedByTrip(list, { to: 'Jewel', end: { lat: 1.4, lng: 103.8 } }, now)).toBe(list);
  expect(visitedByTrip(list, { to: 'Elsewhere', end }, now)).toBe(list);
  // The first trip's date stays, but a trip counts for more than a tick.
  const been: SavedPlace[] = [{ place: jewel, visited: { at: 1, by: 'trip' } }];
  expect(visitedByTrip(been, { to: 'Jewel', end }, now)).toBe(been);
  expect(visitedByTrip([{ place: jewel, visited: { at: 1, by: 'you' } }], { to: 'Jewel', end }, now)[0].visited?.by).toBe('trip');
});

it('takes out the trip made today, and no other', () => {
  const today = newTrip(null, jewel, at('2026-12-26T18:00:00'), plan);
  const any = newTrip(null, jewel, null, plan);
  const later = newTrip(null, jewel, at('2026-12-27T00:30:00'), plan);
  expect(withoutMade([today, any, later], { to: 'Jewel', end }, now)).toEqual([any, later]);
});

it("ticks and unticks, but leaves a trip's tick alone", () => {
  const list: SavedPlace[] = [{ place: jewel }];
  const on = ticked(list, placeKey(jewel), now);
  expect(on[0].visited).toEqual({ at: now, by: 'you' });
  expect(ticked(on, placeKey(jewel), now)).toEqual(list);
  const been: SavedPlace[] = [{ place: jewel, visited: { at: 1, by: 'trip' } }];
  expect(ticked(been, placeKey(jewel), now)).toEqual(been);
  expect(isSavedPlace(on[0])).toBe(true);
  expect(isSavedPlace({ place: jewel, visited: { at: 'x' } })).toBe(false);
});

it('lists places been to latest first', () => {
  const been = (name: string, t: number): SavedPlace => ({ place: place(name), visited: { at: t, by: 'you' } });
  const [a, b] = [been('A', 1), been('B', 2)];
  expect(byVisit([a, { place: jewel }, b])).toEqual({ toVisit: [{ place: jewel }], been: [b, a] });
});
