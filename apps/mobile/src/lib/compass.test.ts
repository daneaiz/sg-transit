import { facingOf, isSure, keepWatching, RETRY_MS, onScreen, shortWay, turnedEnough } from './compass';

describe('facingOf', () => {
  it('goes by true north, and by the magnet until that is known', () => {
    expect(facingOf({ trueHeading: 90, magHeading: 89, accuracy: 3 })).toBe(90);
    expect(facingOf({ trueHeading: -1, magHeading: 89, accuracy: 1 })).toBe(89);
    expect(facingOf({ trueHeading: 360, magHeading: 0, accuracy: 3 })).toBe(0);
  });
  it('still gives a direction when the compass is unsure, and says so', () => {
    expect(facingOf({ trueHeading: 90, magHeading: 90, accuracy: 0 })).toBe(90);
    expect(isSure({ trueHeading: 90, magHeading: 90, accuracy: 0 })).toBe(false);
    expect(isSure({ trueHeading: 90, magHeading: 90, accuracy: 1 })).toBe(true);
  });
  it('says nothing without a direction', () => {
    expect(facingOf({ trueHeading: -1, magHeading: -1, accuracy: 3 })).toBeNull();
  });
});

describe('keepWatching', () => {
  const reading = { trueHeading: 90, magHeading: 90, accuracy: 3 };
  function setUp() {
    const watches: { read(r: typeof reading): void; fail(): void; remove: jest.Mock }[] = [];
    const watch = jest.fn(async (read: (r: typeof reading) => void, fail: () => void) => {
      const remove = jest.fn();
      watches.push({ read, fail, remove });
      return { remove };
    });
    const onReading = jest.fn();
    return { watches, watch, onReading, stop: keepWatching(watch, onReading) };
  }
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('starts again after the compass fails, as iOS never does by itself', async () => {
    const { watches, watch, onReading } = setUp();
    await jest.advanceTimersByTimeAsync(0);
    watches[0].read(reading);
    watches[0].fail();
    expect(onReading).toHaveBeenLastCalledWith(null);
    await jest.advanceTimersByTimeAsync(RETRY_MS);
    expect(watch).toHaveBeenCalledTimes(2);
    expect(watches[0].remove).toHaveBeenCalledTimes(1);
    watches[1].read(reading);
    expect(onReading).toHaveBeenLastCalledWith(reading);
  });
  it('starts again once for each failure, and hears no more from the watch before', async () => {
    const { watches, watch, onReading } = setUp();
    await jest.advanceTimersByTimeAsync(0);
    watches[0].fail();
    watches[0].fail();
    await jest.advanceTimersByTimeAsync(RETRY_MS * 3);
    expect(watch).toHaveBeenCalledTimes(2);
    watches[0].read(reading);
    expect(onReading).not.toHaveBeenCalledWith(reading);
  });
  it('removes a watch that failed before it was handed over', async () => {
    const remove = jest.fn();
    const watch = jest.fn(async (_: unknown, fail: () => void) => { fail(); return { remove }; });
    const stop = keepWatching(watch, jest.fn());
    await jest.advanceTimersByTimeAsync(0);
    expect(remove).toHaveBeenCalledTimes(1);
    stop();
  });
  it('stays stopped', async () => {
    const { watches, watch, onReading, stop } = setUp();
    await jest.advanceTimersByTimeAsync(0);
    watches[0].fail();
    stop();
    onReading.mockClear();
    await jest.advanceTimersByTimeAsync(RETRY_MS * 3);
    watches[0].read(reading);
    expect(watch).toHaveBeenCalledTimes(1);
    expect(watches[0].remove).toHaveBeenCalledTimes(1);
    expect(onReading).not.toHaveBeenCalled();
  });
  it('removes a watch that comes only after stopping', async () => {
    const { watches, stop } = setUp();
    stop();
    await jest.advanceTimersByTimeAsync(0);
    expect(watches[0].remove).toHaveBeenCalledTimes(1);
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

describe('turnedEnough', () => {
  it('leaves the map alone while the hand only shakes', () => {
    expect(turnedEnough(90, 91)).toBe(false);
    expect(turnedEnough(359.5, 360.5)).toBe(false);
    expect(turnedEnough(90, 93)).toBe(true);
    expect(turnedEnough(90, 87)).toBe(true);
  });

  it('goes by the short way round', () => {
    expect(turnedEnough(359, 1)).toBe(true);
    expect(turnedEnough(359, 360)).toBe(false);
    expect(turnedEnough(1, 361)).toBe(false);
  });

  it('counts the compass coming and going', () => {
    expect(turnedEnough(null, 10)).toBe(true);
    expect(turnedEnough(10, null)).toBe(true);
    expect(turnedEnough(null, null)).toBe(false);
  });
});
