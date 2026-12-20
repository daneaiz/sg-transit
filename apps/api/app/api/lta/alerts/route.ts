import { NextResponse } from "next/server";
import { datamall, normaliseAlerts } from "@/lib/lta";

// MRT/LRT service status. The DataMall key stays on the server.

export async function GET() {
  try {
    const raw = await datamall("TrainServiceAlerts");
    return NextResponse.json(normaliseAlerts(raw, new Date().toISOString()), {
      headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=120" },
    });
  } catch (err) {
    console.error(err);
    return NextResponse.json(
      { error: "Train alerts are unavailable right now." },
      { status: 502, headers: { "Cache-Control": "no-store" } },
    );
  }
}
