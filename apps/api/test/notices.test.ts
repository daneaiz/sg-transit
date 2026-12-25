import { describe, expect, it } from "vitest";
import { GET } from "@/app/api/notices/route";
import { NOTICES, currentNotices } from "@/lib/notices";

const night = (day: string) => ({ from: `2027-01-${day}T00:00:00+08:00`, until: `2027-01-${day}T05:00:00+08:00` });

describe("notices", () => {
  it("leaves out what is over, and puts the soonest first", () => {
    const now = Date.parse("2027-01-10T05:00:00+08:00");
    expect(currentNotices([night("20"), night("10"), night("12")], now)).toEqual([night("12"), night("20")]);
  });
  it("keeps one under way", () => {
    expect(currentNotices([night("10")], Date.parse("2027-01-10T04:59:00+08:00"))).toHaveLength(1);
  });
  // A typing mistake here would show a wrong time, or nothing at all.
  it("lists only notices with Singapore times that end after they start", () => {
    for (const n of NOTICES) {
      expect(n.from).toMatch(/^\d{4}-\d\d-\d\dT\d\d:\d\d:00\+08:00$/);
      expect(n.until).toMatch(/^\d{4}-\d\d-\d\dT\d\d:\d\d:00\+08:00$/);
      expect(Date.parse(n.until)).toBeGreaterThan(Date.parse(n.from));
    }
  });
  it("answers with a list and cache headers", async () => {
    const r = await GET();
    expect(r.status).toBe(200);
    expect(r.headers.get("cache-control")).toBe("public, s-maxage=300, stale-while-revalidate=300");
    expect(Array.isArray((await r.json()).notices)).toBe(true);
  });
});
