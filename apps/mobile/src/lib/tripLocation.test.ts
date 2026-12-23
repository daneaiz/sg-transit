import { permissionState, toFix } from './tripLocation';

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
  it('is granted before any fix and with accurate fixes', () => {
    expect(permissionState(granted, null)).toBe('granted');
    expect(permissionState(granted, 20)).toBe('granted');
    expect(permissionState(granted, 1000)).toBe('granted');
  });
  it('is imprecise when the latest fix is worse than 1 km', () => {
    expect(permissionState(granted, 1500)).toBe('imprecise');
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
  it('never counts a fix with no accuracy as a good one', () => {
    expect(at(1, null).accuracy).toBe(Infinity);
  });
});
