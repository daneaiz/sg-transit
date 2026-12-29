import { sleep } from "workflow";
import { findStop, stops } from "@transport/shared";
import {
  alertText, startWatch, watchStep, type BusAlertData, type BusAlertKind, type BusAlertRequest, type WatchState,
} from "@transport/shared/busAlert";
import type { NextBus } from "@transport/shared/types";
import { datamall, normaliseArrivals } from "@/lib/lta";
import { push } from "@/lib/push";

/** Far more than two hours ahead takes. Only there so that nothing runs for ever. */
const MOST_LOOKS = 250;
/** An alert that comes later than this says something that is no longer true. */
const TTL_S: Record<BusAlertKind, number> = { leave: 180, soon: 90 };

/** Watches one bus for one rider, tells them when to go and when it is near, then forgets them. */
export async function watchBus(alert: BusAlertRequest) {
  "use workflow";
  let state = startWatch(alert.eta, alert.walk);
  for (let looks = 0; looks < MOST_LOOKS; looks++) {
    const next = await lookAndTell(alert, state);
    if (next.waitMs === null) return;
    state = next.state;
    await sleep(next.waitMs);
  }
}

/** In one step, not two: the free plan counts them. */
export async function lookAndTell(alert: BusAlertRequest, state: WatchState): Promise<{ state: WatchState; waitMs: number | null }> {
  "use step";
  const { stop, service, destination, walk, token } = alert;
  const next = await busesOf(stop, service, destination);
  const now = Date.now();
  const step = watchStep(state, walk, next, now);
  if (step.alert) {
    const name = findStop(stops, stop)?.name ?? `stop ${stop}`;
    const data: BusAlertData = { kind: step.alert, stop, service, ...(destination && { destination }) };
    const there = await push(token, { ...alertText(step.alert, service, name, step.state.eta, walk, now), ttl: TTL_S[step.alert], data });
    if (!there) return { state: step.state, waitMs: null };
  }
  return { state: step.state, waitMs: step.waitMs };
}

/** The coming buses of a service, on the same way as the app shows them. null when LTA does not answer. */
async function busesOf(stop: string, service: string, destination?: string): Promise<NextBus[] | null> {
  try {
    const { services } = normaliseArrivals(await datamall("v3/BusArrival", { BusStopCode: stop }), "");
    const rows = services.filter((s) => s.service === service);
    return (rows.find((s) => s.destination === destination) ?? rows[0])?.next ?? [];
  } catch (err) {
    console.error(err);
    return null;
  }
}
