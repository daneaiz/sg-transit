import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "@/app/api/onemap/walk/route";

const ask = (query: string) => GET(new Request(`http://x/api/onemap/walk?${query}`));
const fetchMock = vi.fn();

beforeEach(() => {
  vi.stubEnv("ONEMAP_EMAIL", "");
  vi.stubEnv("ONEMAP_TOKEN", "token");
  vi.stubGlobal("fetch", fetchMock);
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  fetchMock.mockReset();
});

describe("GET /api/onemap/walk", () => {
  it("answers with how far it is and the line to follow", async () => {
    fetchMock.mockResolvedValue(Response.json({ route_summary: { total_distance: 39 }, route_geometry: "_p~iF~ps|U_ulLnnqC" }));
    const res = await ask("from=1.3109,103.9333&to=1.3107,103.9330");
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ km: 0.039, line: [[38.5, -120.2], [40.7, -120.95]] });
    expect(String(fetchMock.mock.calls[0][0])).toContain("routeType=walk");
  });

  it("turns down points outside Singapore", async () => {
    expect((await ask("from=1.3109,103.9333&to=51.5,0")).status).toBe(400);
    expect((await ask("from=1.3109,103.9333")).status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("is a 502, not kept, when OneMap fails", async () => {
    fetchMock.mockResolvedValue(new Response("", { status: 500 }));
    const res = await ask("from=1.3109,103.9333&to=1.3107,103.9330");
    expect(res.status).toBe(502);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
  });
});
