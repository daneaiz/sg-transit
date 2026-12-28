import { placeOf, SAID, spotView } from './spotView';

const stop = { lat: 1.34, lng: 103.88 };
const size = { width: 390, height: 200 };

describe('spotView', () => {
  it('looks at the stop from close by when the rider is not known, or abroad', () => {
    const alone = spotView(stop, null, size, 60);
    expect(alone.zoom).toBe(16);
    expect(alone.center[0]).toBeCloseTo(stop.lng);
    expect(alone.center[1]).toBeCloseTo(stop.lat);
    expect(spotView(stop, { lat: 51.5, lng: 0 }, size, 60)).toEqual(alone);
  });
  it('takes in the rider too, from further out the further they are', () => {
    const near = spotView(stop, { lat: 1.344, lng: 103.88 }, size, 60);
    const far = spotView(stop, { lat: 1.38, lng: 103.88 }, size, 60);
    expect(near.center[1]).toBeCloseTo(1.342);
    expect(near.zoom).toBeLessThan(16);
    expect(far.zoom).toBeLessThan(near.zoom);
  });
  it('keeps clear of what covers the top', () => expect(spotView(stop, null, size, 60).padding.top).toBeGreaterThan(60));

  it('makes room for a bubble over a bus, only when it has too little', () => {
    const full = { width: 390, height: 570 }, bus = { lat: 1.325, lng: 103.885 };
    for (const left of [{ lat: 1.349, lng: 103.88 }, { lat: 1.341, lng: 103.871 }, { lat: 1.335, lng: 103.889 }]) {
      const view = spotView(stop, null, full, 0, bus, [left], left);
      const { x, y } = placeOf(left, view, full);
      expect(x - SAID.width / 2).toBeGreaterThanOrEqual(0);
      expect(x + SAID.width / 2).toBeLessThanOrEqual(full.width);
      expect(y - 49 - SAID.height).toBeGreaterThanOrEqual(0);
    }
    const below = { lat: 1.332, lng: 103.881 };
    expect(spotView(stop, null, full, 0, bus, [below], below)).toEqual(spotView(stop, null, full, 0, bus, [below]));
  });

  // The buttons reach 48 below the clock, 104 in from the left and 60 from the right.
  const phone = { width: 402, height: 212 };
  const covered = (at: typeof stop, view: ReturnType<typeof spotView>, side: number, up: number) => {
    const { x, y } = placeOf(at, view, phone);
    return y - up < 62 + 48 - 0.01 && (x - side < 104 - 0.01 || x + side > phone.width - 60 + 0.01);
  };
  it('keeps the pin and the rider out from under the buttons, whichever way the rider is', () => {
    for (let turn = 0; turn < 360; turn += 5) {
      for (const far of [0.0005, 0.003, 0.03]) {
        const me = { lat: stop.lat + far * Math.sin((turn * Math.PI) / 180), lng: stop.lng + far * Math.cos((turn * Math.PI) / 180) };
        const view = spotView(stop, me, phone, 62);
        expect([turn, far, covered(stop, view, 20, 48), covered(me, view, 14, 14)]).toEqual([turn, far, false, false]);
        for (const at of [stop, me]) {
          const { x, y } = placeOf(at, view, phone);
          expect(x > 40 && x < phone.width - 40 && y > 62 && y < phone.height - 20).toBe(true);
        }
      }
    }
  });
  it('takes in the bus too, clear of the buttons and the credit', () => {
    const me = { lat: stop.lat - 0.002, lng: stop.lng + 0.001 };
    for (let turn = 0; turn < 360; turn += 5) {
      for (const far of [0.001, 0.01, 0.06]) {
        const bus = { lat: stop.lat + far * Math.sin((turn * Math.PI) / 180), lng: stop.lng + far * Math.cos((turn * Math.PI) / 180) };
        const view = spotView(stop, me, phone, 62, bus);
        expect([turn, far, covered(stop, view, 20, 48), covered(me, view, 14, 14), covered(bus, view, 20, 48)]).toEqual([turn, far, false, false, false]);
        for (const at of [stop, me, bus]) {
          const { x, y } = placeOf(at, view, phone);
          expect(x > 40 && x < phone.width - 40 && y > 62 && y < phone.height - 37).toBe(true);
        }
      }
    }
  });
});
