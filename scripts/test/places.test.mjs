import { expect, it } from "vitest";
import { hawkerName, toHawkers, toMalls } from "../lib/places.mjs";

it("calls hawker centres what people do", () => {
  expect(hawkerName("Newton Food Centre")).toBe("Newton Food Centre");
  expect(hawkerName("Redhill Lane Blk 85 (Redhill Food Centre)")).toBe("Redhill Food Centre");
  expect(hawkerName("Jurong West Street 52 Blk 505")).toBe("Blk 505 Jurong West Street 52");
  expect(hawkerName("Circuit Road Blk 79/79A")).toBe("Blk 79/79A Circuit Road");
  expect(hawkerName("Maxwell Food Centre (Kim Hua Market)")).toBe("Maxwell Food Centre");
  expect(hawkerName("Buffalo Road Blk 665 (Tekka Centre/Zhu Jiao Market)")).toBe("Tekka Centre");
  expect(hawkerName("Jalan Bukit Merah Blk 6 (ABC Brickworks Market/Food Centre)")).toBe("ABC Brickworks Market and Food Centre");
});

it("leaves out hawker centres not built yet, or with only a market", () => {
  const f = (NAME, STATUS, NUMBER_OF_COOKED_FOOD_STALLS) => ({ properties: { NAME, STATUS, NUMBER_OF_COOKED_FOOD_STALLS }, geometry: { coordinates: [103.8, 1.3] } });
  expect(toHawkers([f("B", "Existing (new)", 20), f("C", "Under Construction", 0), f("A", "Existing", 5), f("D", "Existing", 0)]))
    .toEqual([{ name: "A", lat: 1.3, lng: 103.8 }, { name: "B", lat: 1.3, lng: 103.8 }]);
});

it("lists a mall drawn in parts once, and two far apart twice", () => {
  const e = (name, lat) => ({ tags: { name }, center: { lat, lon: 103.8 } });
  expect(toMalls([e("Big Mall", 1.3), e("Big Mall", 1.302), e("Big Mall", 1.4), e("Some Food Centre", 1.3)]))
    .toEqual([{ name: "Big Mall", lat: 1.301, lng: 103.8 }, { name: "Big Mall", lat: 1.4, lng: 103.8 }]);
});
