import type { NextBus } from "./types";

// Telling the rider about one bus: when to set off for the stop, then when the bus is nearly there. The app picks the bus, the server
// watches it.

const MINUTE = 60_000;

/** The rider is told this long before the bus comes. */
export const SOON_MS = 2 * MINUTE;
/** To spare at the stop, for a rider who sets off when told. */
const SPARE_MS = 2 * MINUTE;
/** A bus nearer than this is here before it is worth telling. */
const WORTH_MS = 3 * MINUTE;
/** Shorter walks need no telling when to go. */
const SHORT_WALK_MINUTES = 2;
/** For longer ones the rider is not setting off on foot now. */
const LONG_WALK_MINUTES = 30;

/** How long the walk to count on is: 0 at the stop, or too far from it to walk. */
export const alertWalk = (minutes: number | null): number =>
  minutes === null || minutes <= SHORT_WALK_MINUTES || minutes > LONG_WALK_MINUTES ? 0 : minutes;

const due = (b: NextBus) => Date.parse(b.eta);

/** The first bus the rider can still walk to, and be told about in time. */
export function busToTell(next: NextBus[], now: number, walkMinutes: number): NextBus | null {
  const from = now + Math.max(WORTH_MS, walkMinutes * MINUTE);
  return next.find((b) => due(b) > from) ?? null;
}

/** When the bus that was due at `eta` is due now, by whichever is nearest: LTA does not say which bus is which. null when none is listed. */
export function dueNow(next: NextBus[], eta: number): number | null {
  const off = (t: number) => Math.abs(t - eta);
  return next.map(due).filter(Number.isFinite).reduce<number | null>((a, b) => (a !== null && off(a) <= off(b) ? a : b), null);
}

/** Further off than this it is another bus: a time moves by less between two looks. */
export const OTHER_BUS_MS = 5 * MINUTE;
/** LTA leaves a bus out now and then. Gone this many times in a row, the rider needs the one after it. */
const GONE_LOOKS = 3;

/** When the bus is due, in ms since the epoch, how often it was missing in a row, and whether the rider has been told to go. */
export type WatchState = { eta: number; misses: number; told: boolean };

export const startWatch = (eta: number, walkMinutes: number): WatchState => ({ eta, misses: 0, told: walkMinutes === 0 });

export type BusAlertKind = "leave" | "soon";
export type WatchStep = { state: WatchState; alert: BusAlertKind | null; /** Until the next look. null when it is over. */ waitMs: number | null };

/** Alerts are a little early rather than late. */
const EARLY_MS = 10_000;
const LEAST_WAIT_MS = 20_000;
const MOST_WAIT_MS = 4 * MINUTE;

/** Half of what is left, so that few looks are needed far ahead and a change is still noticed in time. */
const waitFor = (left: number) =>
  left <= 2 * LEAST_WAIT_MS ? Math.max(left, 5_000) : Math.min(Math.max(left / 2, LEAST_WAIT_MS), MOST_WAIT_MS);

/** One look at the times. next: the buses of the service, or null when LTA did not answer, which leaves the last time known to go by. */
export function watchStep(s: WatchState, walkMinutes: number, next: NextBus[] | null, now: number): WatchStep {
  let { eta, misses } = s;
  if (next) {
    const at = dueNow(next, eta);
    if (at !== null && Math.abs(at - eta) <= OTHER_BUS_MS) [eta, misses] = [at, 0];
    else if (++misses >= GONE_LOOKS && at !== null && at > eta) [eta, misses] = [at, 0];
  }
  const end = (alert: BusAlertKind | null): WatchStep => ({ state: { ...s, eta, misses }, alert, waitMs: null });
  // It has been and gone, so telling would only mislead.
  if (eta < now - MINUTE / 2) return end(null);
  if (now >= eta - SOON_MS - EARLY_MS) return end("soon");

  const leaveAt = eta - walkMinutes * MINUTE - SPARE_MS;
  const go = !s.told && now >= leaveAt - EARLY_MS;
  const told = s.told || go;
  return { state: { eta, misses, told }, alert: go ? "leave" : null, waitMs: Math.round(waitFor((told ? eta - SOON_MS : leaveAt) - now)) };
}

/** What the alert says. */
export function alertText(kind: BusAlertKind, service: string, stop: string, eta: number, walkMinutes: number, now: number): { title: string; body: string } {
  const minutes = Math.max(1, Math.round((eta - now) / MINUTE));
  return kind === "leave"
    ? { title: "Time to go 🏃", body: `Bus ${service} reaches ${stop} in ${minutes} min. It’s ${/^(8|11|18)$/.test(String(walkMinutes)) ? "an" : "a"} ${walkMinutes} min walk.` }
    : { title: `Bus ${service} is ${minutes} min away 👀`, body: `Look up from your phone. It’s coming to ${stop}.` };
}

/** What the app asks the server for. walk: in minutes. eta: when the bus is due, in ms since the epoch. */
export type BusAlertRequest = { token: string; stop: string; service: string; destination?: string; eta: number; walk: number };
/** Comes with the alert, for the app to know which bus it was. */
export type BusAlertData = { kind: BusAlertKind; stop: string; service: string; destination?: string };
