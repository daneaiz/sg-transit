import { isTurned, northUp } from './north';

describe('isTurned', () => {
  it('is when north is not up', () => {
    expect(isTurned({ bearing: 40, pitch: 0 })).toBe(true);
    expect(isTurned({ bearing: 320, pitch: 0 })).toBe(true);
    expect(isTurned({ bearing: -40, pitch: 0 })).toBe(true);
    expect(isTurned({ bearing: 180, pitch: 0 })).toBe(true);
  });
  it('is when the map leans back', () => expect(isTurned({ bearing: 0, pitch: 30 })).toBe(true));
  it('is not when it is as good as straight', () => {
    expect(isTurned({ bearing: 0, pitch: 0 })).toBe(false);
    expect(isTurned({ bearing: 359.6, pitch: 0.2 })).toBe(false);
    expect(isTurned({ bearing: 360, pitch: 0 })).toBe(false);
  });
});

describe('northUp', () => {
  it('stays as far in', () => {
    expect(northUp({ zoom: 15, pitch: 0 }, true)).toEqual({ zoom: 15, bearing: 0, pitch: 0 });
    expect(northUp({ zoom: 15, pitch: 60 }, false).zoom).toBe(15);
  });
  it('makes up for the lean on iOS', () => expect(northUp({ zoom: 15, pitch: 60 }, true).zoom).toBeCloseTo(14));
});
