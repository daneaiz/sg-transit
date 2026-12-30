import { etaLabel, type ServiceRow } from '@transport/shared';

/** A bus on the card of a stop. index: its place in the rows given. then: when the one after it comes, if that is known. */
export type CardBus = { index: number; service: string; next: string; then: string | null };

/** How many other buses serve the stop, in words. A bus that goes two ways counts once. Null when all are shown. */
export function moreBuses(rows: ServiceRow[], shown: CardBus[]): string | null {
  const seen = new Set(shown.map((b) => b.service));
  const more = new Set(rows.map((r) => r.service).filter((s) => !seen.has(s))).size;
  return more === 0 ? null : `${more} more ${more === 1 ? 'bus' : 'buses'}`;
}

/** The few buses a card has room for: pinned ones first, then the soonest. Those with no time are left out. */
export function cardBuses(rows: ServiceRow[], pinned: (row: ServiceRow) => boolean, now: number, most = 5): CardBus[] {
  return rows
    .flatMap((row, index) => {
      const due = (row.operating ? row.next : []).flatMap((b) => {
        const label = etaLabel(b.eta, now);
        return label === null ? [] : [{ label, at: Date.parse(b.eta) }];
      });
      if (due.length === 0) return [];
      return [{ index, service: row.service, next: due[0].label, then: due[1]?.label ?? null, at: due[0].at, pinned: pinned(row) }];
    })
    .sort((a, b) => Number(b.pinned) - Number(a.pinned) || a.at - b.at)
    .slice(0, most)
    .map(({ index, service, next, then }) => ({ index, service, next, then }));
}
