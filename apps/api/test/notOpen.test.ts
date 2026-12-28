import { describe, expect, it } from "vitest";
import { stations } from "@transport/shared";
import { isUnopenedStation } from "@/lib/notOpen";

describe("isUnopenedStation", () => {
  it.each([
    "ANG MO KIO MRT STATION (CR11)", "CHOA CHU KANG MRT STATION (JS1)", "JURONG EAST MRT STATION (JE5)", "MRT STATION (JS3)",
    "MOUNT PLEASANT MRT STATION (TE10)", "MARINA SOUTH MRT STATION (TE21)", "BUKIT BROWN MRT STATION (CC18)", "BUKIT BROWN MRT STATION EXIT",
  ])("is so for %s", (name) => expect(isUnopenedStation(name)).toBe(true));

  it.each([
    "ANG MO KIO MRT STATION (NS16)", "ANG MO KIO MRT STATION", "ANG MO KIO MRT STATION EXIT A", "TECK LEE LRT STATION (PW2)",
    "SUNGEI BEDOK MRT STATION (TE31 / DT37)", "XILIN MRT STATION (DT36)", "BEDOK SOUTH MRT STATION (TE30)", "SENGKANG LRT STATION (STC)",
    "MARINA SOUTH PIER MRT STATION (NS28)", "MARINA SOUTH PIER MRT STATION EXIT A", "BUKIT BROWN CHINESE CEMETERY", "AMK HUB", "",
  ])("is not for %s", (name) => expect(isUnopenedStation(name)).toBe(false));

  it("never hides a station the app knows, but for Marina South, which has no trains yet", () => {
    const hidden = stations.filter((s) => s.codes.length > 0 && isUnopenedStation(`${s.name.toUpperCase()} MRT STATION (${s.codes.join(" / ")})`));
    expect(hidden.map((s) => s.name)).toEqual(["Marina South"]);
  });
});
