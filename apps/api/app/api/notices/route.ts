import { NextResponse } from "next/server";
import { NOTICES, currentNotices } from "@/lib/notices";

// Planned LTA maintenance. Asks LTA nothing, so it works while LTA is down.

// What is over depends on the time of the request, so this is never built ahead.
export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({ notices: currentNotices(NOTICES, Date.now()) }, {
    headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=300" },
  });
}
