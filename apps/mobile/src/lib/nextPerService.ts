import { etaLabel } from '@transport/shared';
import type { ServiceRow } from '@transport/shared';

/** Operating services only, each with its first available ETA label; services with none are dropped. */
export function nextPerService(rows: ServiceRow[], now: number): { service: string; label: string }[] {
  const out: { service: string; label: string }[] = [];
  for (const r of rows) {
    if (!r.operating) continue;
    const label = r.next.map((b) => etaLabel(b.eta, now)).find((l): l is string => l !== null);
    if (label) out.push({ service: r.service, label });
  }
  return out;
}
