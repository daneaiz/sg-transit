import type { ServiceRow } from '@transport/shared';

/** A pin is "stop|service|destination"; the destination is empty when it was not known at the time. */
const pinKey = (stop: string, r: ServiceRow) => `${stop}|${r.service}|${r.destination ?? ''}`;

/**
 * The saved pins that cover a row. The destination matters only where the service is listed twice
 * (once per direction): otherwise it can be missing, or change on short trips, for the same bus.
 */
function pinsOn(pins: string[], stop: string, row: ServiceRow, rows: ServiceRow[]): string[] {
  const prefix = `${stop}|${row.service}|`;
  const twice = rows.filter((r) => r.service === row.service).length > 1;
  return pins.filter((p) => p.startsWith(prefix) && (!twice || p === prefix || p === pinKey(stop, row)));
}

export function isPinned(pins: string[], stop: string, row: ServiceRow, rows: ServiceRow[]): boolean {
  return pinsOn(pins, stop, row, rows).length > 0;
}

/** The pins to toggle to flip this row: every pin that covers it, or a new one. */
export function pinsToToggle(pins: string[], stop: string, row: ServiceRow, rows: ServiceRow[]): string[] {
  const on = pinsOn(pins, stop, row, rows);
  return on.length > 0 ? on : [pinKey(stop, row)];
}

type Marked<T> = { item: T; /** Shows the pin that stands for the whole block. */ pin: boolean };

/** Pinned items in a block of their own, the last one marked, and the rest. The order is otherwise kept. */
export function splitPinned<T>(items: T[], pinned: (item: T) => boolean): { block: Marked<T>[]; rest: Marked<T>[] } {
  return {
    block: items.filter(pinned).map((item, i, all) => ({ item, pin: i === all.length - 1 })),
    rest: items.filter((i) => !pinned(i)).map((item) => ({ item, pin: false })),
  };
}
