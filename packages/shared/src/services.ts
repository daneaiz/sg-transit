// Must stay Node-type-stripping friendly: type-only imports, erasable syntax only.
import type { ServiceArrivals, ServiceRow } from "./types";

function parts(s: string): { num: number | null; suffix: string } {
  const m = /^(\d+)(.*)$/.exec(s);
  return m ? { num: Number(m[1]), suffix: m[2] } : { num: null, suffix: s };
}

export function compareService(a: string, b: string): number {
  const pa = parts(a), pb = parts(b);
  if (pa.num !== null && pb.num !== null) {
    if (pa.num !== pb.num) return pa.num - pb.num;
  } else if (pa.num !== null) return -1;
  else if (pb.num !== null) return 1;
  return pa.suffix < pb.suffix ? -1 : pa.suffix > pb.suffix ? 1 : 0;
}

export function mergeServices(live: ServiceArrivals[], scheduled: string[] | undefined): ServiceRow[] {
  const operating: ServiceRow[] = live
    .filter((l) => l.next.length > 0)
    .map((l) => ({ ...l, operating: true }))
    .sort((a, b) => compareService(a.service, b.service));
  const liveCodes = new Set(operating.map((r) => r.service));
  // Live services with no upcoming bus count as not operating, even if unscheduled.
  const idleCodes = new Set([...(scheduled ?? []), ...live.map((l) => l.service)]);
  const idle: ServiceRow[] = [...idleCodes]
    .filter((s) => !liveCodes.has(s))
    .sort(compareService)
    .map((service) => ({ service, operator: "", next: [], operating: false }));
  return [...operating, ...idle];
}

export function minutesUntil(eta: string, now: number): number | null {
  const diff = Date.parse(eta) - now;
  if (!Number.isFinite(diff) || diff < 0) return null;
  return Math.ceil(diff / 60000);
}

/** A bus counts as arriving from this long before its time, as it may be queuing behind others at the stop. */
const ARRIVING_BEFORE_MS = 90_000;
/**
 * And until this long after, while it stops and people board. LTA lists a bus for about a minute past its time, then
 * drops it, so this only cuts in when the times are not being refreshed.
 */
const ARRIVING_AFTER_MS = 90_000;

/** "Arr" or "5 min". null once the bus has left, or when its time is not known. */
export function etaLabel(eta: string, now: number): string | null {
  const diff = Date.parse(eta) - now;
  if (!Number.isFinite(diff) || diff < -ARRIVING_AFTER_MS) return null;
  return diff <= ARRIVING_BEFORE_MS ? "Arr" : `${Math.ceil(diff / 60000)} min`;
}
