import { etaLabel } from '@transport/shared';
import type { ServiceRow } from '@transport/shared';

/** index: the service's place in the rows given. */
export type NextArrival = { index: number; service: string; label: string };

/** Each operating service with its first available ETA label, soonest first; services with none are dropped. */
export function nextPerService(rows: ServiceRow[], now: number): NextArrival[] {
  const out: (NextArrival & { at: number })[] = [];
  rows.forEach((r, index) => {
    if (!r.operating) return;
    for (const b of r.next) {
      const label = etaLabel(b.eta, now);
      if (label === null) continue;
      out.push({ index, service: r.service, label, at: Date.parse(b.eta) });
      return;
    }
  });
  return out.sort((a, b) => a.at - b.at).map(({ index, service, label }) => ({ index, service, label }));
}
