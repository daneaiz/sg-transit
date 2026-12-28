import { facingOf, onScreen, shortWay } from './compass';

describe('facingOf', () => {
  it('goes by true north, and by the magnet until that is known', () => {
    expect(facingOf({ trueHeading: 90, magHeading: 89, accuracy: 3 })).toBe(90);
    expect(facingOf({ trueHeading: -1, magHeading: 89, accuracy: 1 })).toBe(89);
    expect(facingOf({ trueHeading: 360, magHeading: 0, accuracy: 3 })).toBe(0);
  });
  it('says nothing when the compass is unsure', () => {
    expect(facingOf({ trueHeading: 90, magHeading: 90, accuracy: 0 })).toBeNull();
    expect(facingOf({ trueHeading: -1, magHeading: -1, accuracy: 3 })).toBeNull();
  });
});

describe('shortWay', () => {
  it('turns through north rather than all the way around', () => {
    expect(shortWay(350, 10)).toBe(370);
    expect(shortWay(10, 350)).toBe(-10);
    expect(shortWay(370, 20)).toBe(380);
    expect(shortWay(-10, 340)).toBe(-20);
    expect(shortWay(725, 0)).toBe(720);
  });
});

describe('onScreen', () => {
  it('turns with the map', () => {
    expect(onScreen(90, 0, 0)).toBeCloseTo(90);
    expect(onScreen(90, 90, 0)).toBeCloseTo(0);
    expect(onScreen(10, 350, 0)).toBeCloseTo(20);
    expect(onScreen(730, 0, 0)).toBeCloseTo(10);
  });
  it('follows the streets as the map leans back', () => {
    // Ahead, behind and straight to the side stay so.
    expect(onScreen(0, 0, 60)).toBeCloseTo(0);
    expect(Math.abs(onScreen(180, 0, 60))).toBeCloseTo(180);
    expect(onScreen(90, 0, 60)).toBeCloseTo(90);
    // The ground is half as tall there.
    expect(onScreen(45, 0, 60)).toBeCloseTo((Math.atan(2) * 180) / Math.PI);
    expect(onScreen(-45, 0, 60)).toBeCloseTo((-Math.atan(2) * 180) / Math.PI);
  });
});
