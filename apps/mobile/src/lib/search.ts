import { searchStops, stops } from '@transport/shared';
import type { BusStop, PlaceAlong, PlaceResult, Station } from '@transport/shared';

export const MIN_PLACE_QUERY = 2;
export const MAX_PLACE_QUERY = 80;

/** Matches the limits of the /api/onemap/search route. */
export function shouldSearchPlaces(q: string): boolean {
  const n = q.trim().length;
  return n >= MIN_PLACE_QUERY && n <= MAX_PLACE_QUERY;
}

export function localStopResults(q: string): BusStop[] {
  return searchStops(stops, q, 8);
}

/** A bus stop as a destination for the trip planner. */
export function stopAsPlace(s: BusStop): PlaceResult {
  return { building: s.name, address: `${s.code} · ${s.road}`, postcode: '', lat: s.lat, lng: s.lng };
}

/** A station as either end of a trip. */
export function stationAsPlace(s: Station): PlaceResult {
  const address = s.codes.length > 0 ? `Station ${s.codes.join(', ')}` : 'Train station';
  return { building: `${s.name} Stn`, address, postcode: '', lat: s.lat, lng: s.lng };
}

/** A place along a stop's buses, as where a trip ends. */
export const alongAsPlace = ({ kind, name, codes, lat, lng }: Omit<PlaceAlong, 'minutes' | 'buses'>): PlaceResult =>
  (kind === 'station' ? stationAsPlace({ name, codes, lat, lng }) : { building: name, address: '', postcode: '', lat, lng });

export const placeName = (pl: PlaceResult) => calmCase(pl.building || pl.address);

/** What to say under a place's name: its address, or a bus stop's number and road. */
export const placeDetail = (pl: PlaceResult) => {
  const stop = /^(\d{5}) · (.+)$/.exec(pl.address);
  return stop ? `Stop ${stop[1]}, ${stop[2]}` : pl.building ? calmCase(pl.address) : '';
};

/** Only the most recently issued request (and not an invalidated one) is current. */
export function createRequestGate() {
  let latest = 0;
  return {
    next(): () => boolean {
      const id = ++latest;
      return () => id === latest;
    },
    invalidate() {
      latest++;
    },
  };
}

/** Stay in capitals. */
const INITIALS = /^(MRT|LRT|HDB|NUS|NTU|SMU|NTUC|ITE|CC|HQ|UOB|DBS|OCBC|II|III|IV)$/;

/** OneMap writes in capitals: "BUGIS MRT STATION (EW12)" as "Bugis MRT Station (EW12)", without the postcode. */
export function calmCase(text: string): string {
  const short = text.replace(/ SINGAPORE \d{6}$/, '');
  if (short !== short.toUpperCase()) return short;
  return short.replace(/[A-Z0-9'’]+/g, (word) =>
    (INITIALS.test(word) || /\d/.test(word) ? word : word[0] + word.slice(1).toLowerCase()));
}
