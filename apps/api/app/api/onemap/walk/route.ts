import { NextResponse } from "next/server";
import { walkingLeg } from "@/lib/onemap";

// The way on foot between two points, along the streets.
//   GET /api/onemap/walk?from=1.3109,103.9333&to=1.3107,103.9330
// Returns { km, line }.

const TIMEOUT_MS = 6000;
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
    const { km, line } = await walkingLeg({ ...from, name: "" }, { ...to, name: "" }, AbortSignal.timeout(TIMEOUT_MS));
    return NextResponse.json(
      { km, line },
      { headers: { "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=604800" } },
    );
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: "Walking routes are unavailable right now." }, { status: 502, headers: { "Cache-Control": "no-store" } });
  }
}
