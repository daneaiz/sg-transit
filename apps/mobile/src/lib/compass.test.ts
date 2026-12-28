import { facingOf, shortWay } from './compass';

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
