import { isBetterFix, coarseSince, permissionState, quickOrLast, readPermission, stillGood, toFix } from './tripLocation';

const granted = { status: 'granted', canAskAgain: true };

describe('permissionState', () => {
  it('is unknown before the permission has been read', () => {
    expect(permissionState(null, null)).toBe('unknown');
  });
  it('is ask while the system prompt can still be shown', () => {
    expect(permissionState({ status: 'undetermined', canAskAgain: true }, null)).toBe('ask');
  });
  it('is denied once refused', () => {
    expect(permissionState({ status: 'denied', canAskAgain: false }, null)).toBe('denied');
    expect(permissionState({ status: 'denied', canAskAgain: true }, null)).toBe('denied');
    expect(permissionState({ status: 'undetermined', canAskAgain: false }, null)).toBe('denied');
  });
  it('is granted until fixes have been worse than 1 km for 30 s', () => {
    expect(permissionState(granted, null)).toBe('granted');
    expect(permissionState(granted, 0)).toBe('granted');
    expect(permissionState(granted, 29_999)).toBe('granted');
    expect(permissionState(granted, 30_000)).toBe('imprecise');
  });
  it('on iOS follows Precise Location, not the fixes', () => {
    const reduced = { ...granted, ios: { accuracy: 'reduced' as const, scope: 'whenInUse' as const } };
    const full = { ...granted, ios: { accuracy: 'full' as const, scope: 'whenInUse' as const } };
    expect(permissionState(reduced, null)).toBe('imprecise');
    expect(permissionState(full, 60_000)).toBe('granted');
  });
});

describe('coarseSince', () => {
  const f = (at: number, accuracy: number) => ({ lat: 1.3, lng: 103.8, accuracy, speed: null, at });
  it('starts at the first fix worse than 1 km and keeps that start', () => {
    expect(coarseSince(null, f(1000, 1500))).toBe(1000);
    expect(coarseSince(1000, f(5000, 1200))).toBe(1000);
  });
  it('ends at a fix of 1 km or better', () => {
    expect(coarseSince(1000, f(5000, 1000))).toBeNull();
    expect(coarseSince(null, f(5000, 20))).toBeNull();
  });
});

describe('readPermission', () => {
  it('passes on what the phone says', async () => {
    await expect(readPermission(async () => granted)).resolves.toBe(granted);
  });
  it('counts a failed read as denied, so the screen is not stuck', async () => {
    const p = await readPermission(() => Promise.reject(new Error('no')));
    expect(permissionState(p, null)).toBe('denied');
  });
});

describe('toFix', () => {
  const at = (speed: number | null, accuracy: number | null = 12, heading: number | null = null) =>
    toFix({
      coords: { latitude: 1.3, longitude: 103.8, accuracy, speed, altitude: null, altitudeAccuracy: null, heading },
      timestamp: 5000,
    });

  it('keeps position, accuracy, speed in m/s and the location timestamp', () => {
    expect(at(4)).toEqual({ lat: 1.3, lng: 103.8, accuracy: 12, speed: 4, at: 5000, heading: null });
    expect(at(0).speed).toBe(0);
  });
  it('treats a negative or missing speed as unknown', () => {
    expect(at(-1).speed).toBeNull();
    expect(at(null).speed).toBeNull();
  });
  it('keeps the GPS course, treating a negative one as unknown', () => {
    expect(at(4, 12, 270).heading).toBe(270);
    expect(at(4, 12, -1).heading).toBeNull();
  });
  it('never counts a fix with no accuracy, or a negative one, as a good one', () => {
    expect(at(1, null).accuracy).toBe(Infinity);
    expect(at(1, -1).accuracy).toBe(Infinity);
  });
});

describe('isBetterFix', () => {
  const fix = (accuracy: number, at = 0) => ({ lat: 1.3, lng: 103.8, accuracy, speed: null, at });
  it('takes closer fixes, and the latest among close ones', () => {
    expect(isBetterFix(null, fix(200), 0)).toBe(true);
    expect(isBetterFix(fix(100), fix(60), 0)).toBe(true);
    expect(isBetterFix(fix(60), fix(100), 0)).toBe(false);
    expect(isBetterFix(fix(10), fix(25), 0)).toBe(true);
  });
  it('ignores one the phone remembered from before, or too rough to help', () => {
    expect(isBetterFix(null, fix(10), 60_000)).toBe(false);
    expect(isBetterFix(null, fix(3000), 0)).toBe(false);
  });
});

describe('quickOrLast', () => {
  const fix = (accuracy: number, at: number) => ({ lat: 1.3, lng: 103.8, accuracy, speed: null, at });
  it('keeps a close position from a moment ago over a rough new one', () => {
    const last = fix(10, 0);
    expect(quickOrLast(last, fix(400, 5000), 5000)).toBe(last);
  });
  it('takes the new one when it is close too, or the last is old or missing', () => {
    const close = fix(25, 5000);
    expect(quickOrLast(fix(10, 0), close, 5000)).toBe(close);
    const rough = fix(400, 60_000);
    expect(quickOrLast(fix(10, 0), rough, 60_000)).toBe(rough);
    expect(quickOrLast(null, rough, 60_000)).toBe(rough);
  });
  it('stillGood lets a position go after a minute', () => {
    expect(stillGood(fix(10, 0), 59_999)).not.toBeNull();
    expect(stillGood(fix(10, 0), 60_000)).toBeNull();
  });
});
