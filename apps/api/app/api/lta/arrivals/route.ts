import { NextResponse } from "next/server";
import { datamall, normaliseArrivals } from "@/lib/lta";

// Live bus arrivals for one stop. The DataMall key stays on the server.

export async function GET(request: Request) {
  const stop = new URL(request.url).searchParams.get("stop")?.trim() ?? "";
  if (!/^\d{5}$/.test(stop)) {
    return NextResponse.json({ error: "stop must be a 5-digit bus stop code." }, { status: 400 });
  }
  try {
    const raw = await datamall("v3/BusArrival", { BusStopCode: stop });
    return NextResponse.json(normaliseArrivals(raw, new Date().toISOString()), {
      // Under the 10 seconds between the app's requests when it follows a bus, and never an older answer first.
      headers: { "Cache-Control": "public, s-maxage=8" },
    });
  } catch (err) {
    console.error(err);
    return NextResponse.json(
      { error: "Bus arrivals are unavailable right now." },
      { status: 502, headers: { "Cache-Control": "no-store" } },
    );
  }
}
