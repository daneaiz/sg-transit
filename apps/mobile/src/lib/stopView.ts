import { busRoutes, etaLabel, inSingapore, stopServices, type ArrivalsResponse, type BusStop, type Load, type NextBus, type Point, type ServiceRow } from '@transport/shared';
import { ServerError } from '../api';
import { hourInSingapore } from './notice';

export const STALE_MS = 120_000;

export function stopTitle(stop: BusStop | undefined, code: string): string {
  return stop ? stop.name : `Stop ${code} (no longer listed)`;
}

export function isStale(now: number, lastSuccess: number | undefined): boolean {
  return lastSuccess !== undefined && now - lastSuccess > STALE_MS;
}

/** Short line for a card whose latest refresh failed but still shows older data. */
export function couldntUpdateLabel(now: number, lastSuccess: number | undefined): string {
  if (lastSuccess === undefined) return "Couldn't update";
  return `Couldn't update. Times are ${minutesOld(now, lastSuccess)} min old`;
}

const minutesOld = (now: number, lastSuccess: number) => Math.floor(Math.max(0, now - lastSuccess) / 60000);

/** The same, on the Stop screen, beside a button to try again. */
export function staleTimesLabel(now: number, lastSuccess: number | undefined): string {
  if (lastSuccess === undefined) return "Couldn't update.";
  const minutes = minutesOld(now, lastSuccess);
  return minutes < 1 ? "Couldn't update these times." : `Times are ${minutes} min old. Couldn't update.`;
}

/** A service's next buses as a sentence: "In 6 min", then ", then 20 and 35". null when none are due. */
export function nextBusesText(row: ServiceRow, now: number): { first: string; rest: string } | null {
  const [first, ...rest] = (row.operating ? row.next : []).map((b) => etaLabel(b.eta, now)).filter((l) => l !== null);
  if (first === undefined) return null;
  return {
    first: first === 'Arr' ? 'Arriving now' : `In ${first}`,
    rest: rest.length > 0 ? `, then ${rest.map((l) => (l === 'Arr' ? '1' : l.replace(' min', ''))).join(' and ')}` : '',
  };
}

export const NO_TIMES = "Bus times aren't available right now";

/** Runs all day, so far as its number tells: not a short trip (12A), an express (12e), or a peak-hour city service (6xx). */
const allDay = (service: string) => /^\d+[GW]?$/.test(service) && !/^[56]\d\d/.test(service);

/**
 * Whether bus times are missing, rather than no bus being due: LTA could not be asked, or answered with no buses at
 * all at an hour when some must be running. Late at night no buses is the truth, unless maintenance is on.
 */
export function timesMissing(
  { data, error }: { data?: ArrivalsResponse; error?: Error }, scheduled: string[] | undefined, now: number, maintenance: boolean,
): boolean {
  if (!data) return error instanceof ServerError;
  if (data.services.some((s) => s.next.length > 0)) return false;
  const hour = hourInSingapore(now);
  return (scheduled ?? []).some(allDay) && (maintenance || (hour >= 6 && hour < 23));
}

/** Where a bus is, how many minutes it needs from there to the stop, and when it gets there, in ms since the epoch. */
export type BusPlace = Point & { minutes: number; eta: number };

/** Where the next bus to come is, or null when that is not known. */
export function nextBusPlace(row: ServiceRow, now: number): BusPlace | null {
  const bus = row.next.find((b) => etaLabel(b.eta, now) !== null);
  if (bus?.lat === undefined || bus.lng === undefined) return null;
  const at = { lat: bus.lat, lng: bus.lng };
  const eta = Date.parse(bus.eta);
  return inSingapore(at) ? { ...at, minutes: Math.max(0, (eta - now) / 60_000), eta } : null;
}

/** Grey out times that may no longer be live. */
export function timesGrey(now: number, lastSuccess: number | undefined, error: Error | undefined): boolean {
  return error !== undefined || isStale(now, lastSuccess);
}

export function updatedLabel(now: number, lastSuccess: number | undefined, error: Error | undefined): string {
  const ms = lastSuccess === undefined ? undefined : Math.max(0, now - lastSuccess);
  if (error) {
    return ms === undefined
      ? "Couldn't update."
      : `Couldn't update. Last updated ${Math.floor(ms / 60000)} min ago`;
  }
  return ms === undefined ? '' : `Updated ${Math.floor(ms / 1000)} s ago`;
}

/** How full a bus is, or null when it has seats, which nearly all do. */
export function crowdLabel(load: Load): string | null {
  return load === 'SDA' ? 'Standing' : load === 'LSD' ? 'Packed' : null;
}

export function deckLabel(type: NextBus['type']): string {
  return type === 'DD' ? 'Double' : type === 'BD' ? 'Bendy' : 'Single';
}

/** What the missing notes on the buses mean; null when no bus is due. */
export function busesNote(rows: ServiceRow[]): string | null {
  const buses = rows.flatMap((r) => (r.operating ? r.next : []));
  if (buses.length === 0) return null;
  const seats = 'Buses have seats unless marked Standing or Packed.';
  return buses.every((b) => b.wheelchair) ? `${seats} All take wheelchairs.` : seats;
}

/** DataMall line codes (NSL, NEL, ...) → 2-letter codes used in mrt.ts. */
export function lineCodeFromDataMall(line: string): string {
  return line.slice(0, 2).toUpperCase();
}

/** The name of the last stop of a bus, as far as that is known: the one it says, or else the end of its route. */
export function towards(row: ServiceRow, end: string | undefined, stops: BusStop[]): string | undefined {
  const code = row.destination ?? end;
  return code === undefined ? undefined : stops.find((s) => s.code === code)?.name ?? `Stop ${code}`;
}

/** A key for each row that stays the same as times come in, whichever rows come and go around it. */
export function steadyKeys(rows: ServiceRow[]): string[] {
  const count = new Map<string, number>();
  return rows.map((r) => {
    const nth = count.get(r.service) ?? 0;
    count.set(r.service, nth + 1);
    return `${r.service}|${nth}`;
  });
}

/**
 * A list key for each row, plus a destination name for any service listed more than once at
 * this stop (e.g. a loop service passing in both directions), so riders can tell them apart.
 */
export function rowLabels(rows: ServiceRow[], stops: BusStop[]): { key: string; to?: string }[] {
  const count = new Map<string, number>();
  for (const r of rows) count.set(r.service, (count.get(r.service) ?? 0) + 1);
  return rows.map((r, i) => {
    const key = `${r.service}|${r.destination ?? ''}|${i}`;
    if ((count.get(r.service) ?? 0) < 2 || !r.destination) return { key };
    const stop = stops.find((s) => s.code === r.destination);
    return { key, to: stop ? stop.name : `Stop ${r.destination}` };
  });
}

/** Whether a bus calls at the stop on its way in both directions, so that its times say where each goes. */
export const servedBothWays = (code: string): boolean =>
  (stopServices[code] ?? []).some((service) => (busRoutes[service] ?? []).filter((r) => r.stops.includes(code)).length > 1);
