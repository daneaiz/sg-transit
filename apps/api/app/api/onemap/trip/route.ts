import { NextResponse } from "next/server";
import { tripPlans } from "@/lib/trips";

// Public transport trip plans leaving now, with every stop and the route lines.
//   GET /api/onemap/trip?from=1.3145,103.9100&to=1.3540,103.9430
// Returns { plans: TripPlan[], later?: TripPlan[] }: with nothing running now, `later` has the next morning's first trips.

const inSingapore = (p: { lat: number; lng: number }) => p.lat > 1.1 && p.lat < 1.5 && p.lng > 103.5 && p.lng < 104.2;
const parse = (s: string) => {
  const [lat, lng] = s.split(",").map(Number);
  return Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : null;
};

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const from = parse(params.get("from") ?? "");
  const to = parse(params.get("to") ?? "");
  if (!from || !inSingapore(from) || !to || !inSingapore(to)) {
    return NextResponse.json({ error: "Give one 'from' and one 'to' point in Singapore." }, { status: 400 });
  }
  try {
    return NextResponse.json(
      await tripPlans(from, to),
      { headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=60" } },
    );
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: "Trip planning is unavailable right now." }, { status: 502, headers: { "Cache-Control": "no-store" } });
  }
}
