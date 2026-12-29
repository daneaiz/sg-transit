import { NextResponse } from "next/server";
import { start } from "workflow/api";
import { stopServices } from "@transport/shared";
import type { BusAlertRequest } from "@transport/shared/busAlert";
import { isPushToken } from "@/lib/push";
import { watchBus } from "@/workflows/busAlert";

// Watches one bus for one rider, and tells their phone when to go and when it is near.
//   POST /api/bus-alert { token, stop, service, destination?, eta, walk }
// Returns { id }, for asking about it and for stopping it.

/** LTA lists no bus further ahead. */
const MOST_AHEAD_MS = 2 * 60 * 60_000;
const MOST_WALK_MINUTES = 30;

function parse(x: unknown, now: number): BusAlertRequest | null {
  if (typeof x !== "object" || x === null) return null;
  const { token, stop, service, destination, eta, walk } = x as Record<string, unknown>;
  if (!isPushToken(token)) return null;
  if (typeof stop !== "string" || typeof service !== "string" || !Object.hasOwn(stopServices, stop) || !stopServices[stop].includes(service)) return null;
  if (destination !== undefined && !(typeof destination === "string" && /^\d{5}$/.test(destination))) return null;
  if (typeof eta !== "number" || !(eta > now && eta < now + MOST_AHEAD_MS)) return null;
  if (typeof walk !== "number" || !Number.isInteger(walk) || walk < 0 || walk > MOST_WALK_MINUTES) return null;
  return { token, stop, service, ...(destination && { destination }), eta, walk };
}

export async function POST(request: Request) {
  const alert = parse(await request.json().catch(() => null), Date.now());
  if (!alert) return NextResponse.json({ error: "That is not a bus to watch." }, { status: 400 });
  try {
    // Where to reach the rider is deleted as soon as the watch is over.
    const run = await start(watchBus, [alert], { experimental_retention: 0 });
    return NextResponse.json({ id: run.runId }, { status: 201 });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: "Alerts are unavailable right now." }, { status: 502 });
  }
}
