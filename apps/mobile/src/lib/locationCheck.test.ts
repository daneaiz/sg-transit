import { addressSpot, agoLabel, apartLabel, isRough, stopsWithin, sureness, withinLabel } from './locationCheck';

it('says how sure and how old a position is', () => {
  expect([0.2, 12.4, 400, 1500, Infinity].map(withinLabel)).toEqual(['Within 1 m', 'Within 12 m', 'Within 400 m', 'Within 1.5 km', 'Not sure at all']);
  expect([-500, 9999, 20_000, 60_000, 185_000].map((ms) => agoLabel(0, ms))).toEqual(['just now', 'just now', '20 s ago', '1 min ago', '3 min ago']);
});

it('tells sure from rough', () => {
  expect(sureness(30)).toMatch(/is sure/);
  expect(sureness(100)).toMatch(/across the road/);
  expect(sureness(101)).toMatch(/isn't sure/);
  expect(sureness(Infinity)).toMatch(/isn't sure/);
});

const at = { lat: 1.32, lng: 103.88 };
const north = (m: number) => ({ lat: at.lat + m / 111_195, lng: at.lng });

it('measures how far apart two positions are', () => expect(apartLabel(at, north(310))).toBe('310 m apart'));

it('keeps the spot of an address through small shifts, and follows real moves', () => {
  expect(addressSpot(null, at)).toBe(at);
  expect(addressSpot(at, north(20))).toBe(at);
  const moved = north(40);
  expect(addressSpot(at, moved)).toBe(moved);
  expect(addressSpot(at, null)).toBeNull();
});

it('offers every stop in the area a rough position covers, ten at least', () => {
  const here = { lat: 1.3204, lng: 103.8849 };
  const few = stopsWithin({ ...here, accuracy: 150 });
  expect(few).toHaveLength(10);
  const wide = stopsWithin({ ...here, accuracy: 700 });
  expect(wide.length).toBeGreaterThan(10);
  expect(wide.length).toBeLessThanOrEqual(20);
  expect(wide.slice(0, 10)).toEqual(few);
  expect([12, 100, 101, Infinity].map(isRough)).toEqual([false, false, true, true]);
});
