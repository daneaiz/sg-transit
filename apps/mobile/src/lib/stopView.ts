import type { BusStop, Load, NextBus, ServiceRow } from '@transport/shared';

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
  return `Couldn't update · ${Math.floor(Math.max(0, now - lastSuccess) / 60000)} min ago`;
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
