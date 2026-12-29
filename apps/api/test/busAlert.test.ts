import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { startWatch } from "@transport/shared/busAlert";

const start = vi.fn(), getRun = vi.fn();
vi.mock("workflow/api", () => ({ start: (...a: unknown[]) => start(...a), getRun: (...a: unknown[]) => getRun(...a) }));

import { POST } from "@/app/api/bus-alert/route";
import { DELETE, GET } from "@/app/api/bus-alert/[id]/route";
import { lookAndTell } from "@/workflows/busAlert";

const MIN = 60_000;
const token = "ExponentPushToken[aaaaaaaaaaaaaaaaaaaaaa]";
const asked = (more = {}) => ({ token, stop: "70251", service: "70", eta: Date.now() + 16 * MIN, walk: 8, ...more });
const post = (body: unknown) => POST(new Request("http://localhost/api/bus-alert", { method: "POST", body: typeof body === "string" ? body : JSON.stringify(body) }));
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const lta = (min: number, destination = "55509") => ({
  BusStopCode: "70251",
  Services: [{ ServiceNo: "70", Operator: "SBST", NextBus: { EstimatedArrival: new Date(Date.now() + min * MIN).toISOString(), DestinationCode: destination, Load: "SEA", Type: "SD" } }],
});

beforeEach(() => {
  process.env.LTA_ACCOUNT_KEY = "test";
  vi.spyOn(console, "error").mockImplementation(() => {});
  start.mockReset().mockResolvedValue({ runId: "wrun_01ABCDEFGHJKMN" });
  getRun.mockReset();
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("POST /api/bus-alert", () => {
  it("starts a watch that forgets the rider when it is over", async () => {
    const r = await post(asked());
    expect(r.status).toBe(201);
    expect(await r.json()).toEqual({ id: "wrun_01ABCDEFGHJKMN" });
    expect(start.mock.calls[0][1]).toEqual([expect.objectContaining({ stop: "70251", service: "70", walk: 8 })]);
    expect(start.mock.calls[0][2]).toEqual({ experimental_retention: 0 });
  });
  it.each([
    ["no body", "nope"], ["a list", []], ["a made-up phone", asked({ token: "me" })], ["a bus that does not stop there", asked({ service: "999" })],
    ["no such stop", asked({ stop: "constructor" })], ["a bus that has gone", asked({ eta: Date.now() - 1 })], ["a bus tomorrow", asked({ eta: Date.now() + 1440 * MIN })],
    ["a time in words", asked({ eta: "soon" })], ["a long walk", asked({ walk: 31 })], ["a bad destination", asked({ destination: "x" })],
  ])("turns down %s", async (_, body) => {
    expect((await post(body)).status).toBe(400);
    expect(start).not.toHaveBeenCalled();
  });
  it("502s when the watch cannot start", async () => {
    start.mockRejectedValue(new Error("down"));
    expect((await post(asked())).status).toBe(502);
  });
});

describe("/api/bus-alert/[id]", () => {
  const req = new Request("http://localhost/");
  const at = (id: string) => ({ params: Promise.resolve({ id }) });
  const run = (status: string, exists = true) => ({ exists: Promise.resolve(exists), status: Promise.resolve(status), cancel: vi.fn() });

  it("says whether it is on", async () => {
    getRun.mockReturnValue(run("running"));
    expect(await (await GET(req, at("wrun_01ABCDEFGHJKMN"))).json()).toEqual({ on: true });
    getRun.mockReturnValue(run("completed"));
    expect(await (await GET(req, at("wrun_01ABCDEFGHJKMN"))).json()).toEqual({ on: false });
    getRun.mockReturnValue(run("", false));
    expect(await (await GET(req, at("wrun_01ABCDEFGHJKMN"))).json()).toEqual({ on: false });
  });
  it("stops one that is on, and only that", async () => {
    const on = run("running"), over = run("completed");
    getRun.mockReturnValueOnce(on).mockReturnValueOnce(over);
    await DELETE(req, at("wrun_01ABCDEFGHJKMN"));
    await DELETE(req, at("wrun_01ABCDEFGHJKMN"));
    expect(on.cancel).toHaveBeenCalledOnce();
    expect(over.cancel).not.toHaveBeenCalled();
  });
  it("does not look up nonsense", async () => {
    expect(await (await GET(req, at("../x"))).json()).toEqual({ on: false });
    expect(getRun).not.toHaveBeenCalled();
  });
});

describe("lookAndTell", () => {
  const alert = asked({ walk: 0 });
  const stub = (min: number, ticket: unknown) => {
    const f = vi.fn(async (url: unknown, _init?: RequestInit) => (String(url).includes("exp.host") ? json({ data: ticket }) : json(lta(min))));
    vi.stubGlobal("fetch", f);
    return () => f.mock.calls.filter(([u]) => String(u).includes("exp.host")).map(([, init]) => JSON.parse(String(init?.body)));
  };
  it("waits while the bus is far", async () => {
    const sent = stub(12, { status: "ok" });
    const { waitMs } = await lookAndTell(alert, startWatch(Date.now() + 12 * MIN, 0));
    expect(waitMs).toBeGreaterThan(60_000);
    expect(sent()).toEqual([]);
  });
  it("tells the phone when the bus is near, and is done", async () => {
    const sent = stub(2, { status: "ok" });
    expect((await lookAndTell(alert, startWatch(Date.now() + 2 * MIN, 0))).waitMs).toBeNull();
    expect(sent()).toEqual([expect.objectContaining({ to: token, title: "Bus 70 is 2 min away 👀", data: { kind: "soon", stop: "70251", service: "70" } })]);
  });
  it("stops for a phone without the app, and tries again when Expo is busy", async () => {
    stub(10, { status: "error", details: { error: "DeviceNotRegistered" } });
    expect((await lookAndTell(asked(), startWatch(Date.now() + 10 * MIN, 8))).waitMs).toBeNull();
    stub(10, { status: "error", details: { error: "MessageRateExceeded" } });
    await expect(lookAndTell(asked(), startWatch(Date.now() + 10 * MIN, 8))).rejects.toThrow("MessageRateExceeded");
  });
  it("goes on by the clock when LTA is down", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("net")));
    expect((await lookAndTell(alert, startWatch(Date.now() + 12 * MIN, 0))).waitMs).toBeGreaterThan(0);
  });
});
