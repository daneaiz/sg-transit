import { placesAlong, stops } from '@transport/shared';
import { alongAsPlace, calmCase, createRequestGate, localStopResults, placeDetail, shouldSearchPlaces, stationAsPlace, stopAsPlace } from './search';

describe('shouldSearchPlaces', () => {
  it('rejects empty and 1-char', () => {
    expect(shouldSearchPlaces('')).toBe(false);
    expect(shouldSearchPlaces('a')).toBe(false);
    expect(shouldSearchPlaces('  a  ')).toBe(false);
  });
  it('accepts 2 to 80 chars (trimmed)', () => {
    expect(shouldSearchPlaces('ab')).toBe(true);
    expect(shouldSearchPlaces(' orchard ')).toBe(true);
    expect(shouldSearchPlaces('x'.repeat(80))).toBe(true);
  });
  it('rejects 81 chars', () => expect(shouldSearchPlaces('x'.repeat(81))).toBe(false));
});

describe('localStopResults', () => {
  it('01012 gives exactly stop 01012', () => {
    const r = localStopResults('01012');
    expect(r.map((s) => s.code)).toEqual(['01012']);
    expect(r[0]).toBe(stops.find((s) => s.code === '01012'));
  });
  it('caps at 8', () => expect(localStopResults('road').length).toBeLessThanOrEqual(8));
  it('empty gives none', () => expect(localStopResults('   ')).toEqual([]));
});

describe('stopAsPlace', () => {
  it('keeps the name and position, and shows the code and road', () => {
    const stop = { code: '01012', name: 'Hotel Grand Pacific', road: 'Victoria St', lat: 1.2968, lng: 103.8525 };
    expect(stopAsPlace(stop)).toEqual({
      building: 'Hotel Grand Pacific', address: '01012 · Victoria St', postcode: '', lat: 1.2968, lng: 103.8525,
    });
  });
});

it('takes a place along the buses as where a trip ends', () => {
  const along = placesAlong('70201');
  const mall = along.find((x) => x.kind === 'mall')!;
  expect(alongAsPlace(mall)).toEqual({ building: mall.name, address: '', postcode: '', lat: mall.lat, lng: mall.lng });
  expect(alongAsPlace(along.find((x) => x.name === 'Aljunied')!)).toMatchObject({ building: 'Aljunied Stn', address: 'Station EW9' });
});

describe('stationAsPlace', () => {
  it('keeps the name and position, and shows the numbers as they are', () => {
    const pl = stationAsPlace({ name: 'Bugis', lat: 1.3, lng: 103.85, codes: ['EW12', 'DT14'] });
    expect(pl).toEqual({ building: 'Bugis Stn', address: 'Station EW12, DT14', postcode: '', lat: 1.3, lng: 103.85 });
    expect(placeDetail(pl)).toBe('Station EW12, DT14');
  });
  it('does without numbers', () => {
    expect(stationAsPlace({ name: 'Beach', lat: 1.25, lng: 103.82, codes: [] }).address).toBe('Train station');
  });
});

describe('createRequestGate', () => {
  it('a later response for an older query is not current', () => {
    const gate = createRequestGate();
    const results: string[] = [];
    let resolveOld!: (v: string) => void;
    const old = new Promise<string>((r) => (resolveOld = r));
    const isOldCurrent = gate.next();
    old.then((v) => isOldCurrent() && results.push(v));
    const isNewCurrent = gate.next();
    Promise.resolve('new').then((v) => isNewCurrent() && results.push(v));
    return Promise.resolve()
      .then(() => resolveOld('old'))
      .then(() => old)
      .then(() => {
        expect(results).toEqual(['new']);
      });
  });
  it('invalidate makes pending requests stale', () => {
    const gate = createRequestGate();
    const cur = gate.next();
    gate.invalidate();
    expect(cur()).toBe(false);
  });
});

it('calmCase takes place names out of capitals', () => {
  expect(calmCase('BUGIS MRT STATION (EW12 / DT14)')).toBe('Bugis MRT Station (EW12 / DT14)');
  expect(calmCase('201 VICTORIA STREET BUGIS+ SINGAPORE 188067')).toBe('201 Victoria Street Bugis+');
  expect(calmCase('Opp Bugis Stn Exit C')).toBe('Opp Bugis Stn Exit C');
});

it('placeDetail tells a stop from an address, and does not repeat a name', () => {
  expect(placeDetail(stopAsPlace({ code: '70161', name: 'Mattar Stn Exit A', road: 'Merpati Rd', lat: 1, lng: 1 }))).toBe('Stop 70161, Merpati Rd');
  expect(placeDetail({ building: 'VIVOCITY', address: '1 HARBOURFRONT WALK SINGAPORE 098585', postcode: '', lat: 1, lng: 1 })).toBe('1 Harbourfront Walk');
  expect(placeDetail({ building: '', address: '1 HARBOURFRONT WALK', postcode: '', lat: 1, lng: 1 })).toBe('');
});
