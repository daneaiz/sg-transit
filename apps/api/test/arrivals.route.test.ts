import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "@/app/api/lta/arrivals/route";
import { GET as GET_ALERTS } from "@/app/api/lta/alerts/route";
import sparse from "./fixtures/arrival-01012-sparse.json";
import disrupted from "./fixtures/alerts-disrupted.json";

const req = (qs: string) => new Request(`http://localhost/api/lta/arrivals${qs}`);
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

beforeEach(() => {
  process.env.LTA_ACCOUNT_KEY = "test";
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("GET /api/lta/arrivals", () => {
  it("rejects bad stop codes", async () => {
    const f = vi.fn();
    vi.stubGlobal("fetch", f);
    expect((await GET(req(""))).status).toBe(400);
    expect((await GET(req("?stop=8313"))).status).toBe(400);
    expect((await GET(req("?stop=abcde"))).status).toBe(400);
    expect(f).not.toHaveBeenCalled();
  });
  it("returns normalised arrivals with cache headers", async () => {
    const f = vi.fn().mockResolvedValue(json(sparse));
    vi.stubGlobal("fetch", f);
    const ok = await GET(req("?stop=01012"));
    expect(ok.status).toBe(200);
    expect(ok.headers.get("cache-control")).toBe("public, s-maxage=15, stale-while-revalidate=15");
    const body = await ok.json();
    expect(body.stop).toBe("01012");
    const [url, init] = f.mock.calls[0];
    expect(String(url)).toContain("BusStopCode=01012");
    expect(init.headers.AccountKey).toBe("test");
  });
  it("502s on upstream failure", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(json({}, 500)));
    const bad = await GET(req("?stop=83139"));
    expect(bad.status).toBe(502);
    expect(bad.headers.get("cache-control")).toBe("no-store");
    expect(await bad.json()).toHaveProperty("error");
  });
});

describe("GET /api/lta/alerts", () => {
  it("returns alerts with cache headers", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(json(disrupted)));
    const r = await GET_ALERTS();
    expect(r.status).toBe(200);
    expect(r.headers.get("cache-control")).toBe("public, s-maxage=60, stale-while-revalidate=120");
    expect((await r.json()).status).toBe("disrupted");
  });
  it("502s (no-store) on a malformed upstream body", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(json({ unexpected: true })));
    const r = await GET_ALERTS();
    expect(r.status).toBe(502);
    expect(r.headers.get("cache-control")).toBe("no-store");
  });
  it("502s on failure", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("net")));
    const r = await GET_ALERTS();
    expect(r.status).toBe(502);
    expect(r.headers.get("cache-control")).toBe("no-store");
  });
});
