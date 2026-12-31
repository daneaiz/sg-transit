import type { PlaceSoon } from '@transport/shared';
import { STALE_MS } from './stopView';

export const placeId = (p: Pick<PlaceSoon, 'kind' | 'name'>) => `${p.kind} ${p.name}`;

/** Places in the order they were first shown in, so that rows stay where they are as their minutes change. New ones go last. */
export function inOrder<T extends Pick<PlaceSoon, 'kind' | 'name'>>(places: T[], order: string[]): T[] {
  const at = new Map(order.map((id, i) => [id, i]));
  const nth = (p: T) => at.get(placeId(p)) ?? order.length;
  return [...places].sort((a, b) => nth(a) - nth(b));
}

/** The time to count waits from. Stands still once the times are old, until new ones come, so that buses do not run out meanwhile. */
export const waitsFrom = (now: number, lastSuccess: number) => Math.min(now, lastSuccess + STALE_MS);

/** What the minutes of the places stand for. */
export function minutesNote(places: Pick<PlaceSoon, 'minutes'>[], live: boolean): string {
  if (!live) return 'Times include the walk, but not the wait for the bus.';
  return places.some((p) => p.minutes !== null) ? 'Times include the wait for the next bus and the walk.' : 'No buses due right now.';
}
