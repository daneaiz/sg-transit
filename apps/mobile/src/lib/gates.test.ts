import { gateName, gateNews, isGate } from './gates';

describe('isGate', () => {
  it('knows a gate from anything else', () => {
    expect(isGate({ lat: 1.31, lng: 103.93, name: 'Gate', near: '' })).toBe(true);
    for (const x of [null, 'gate', {}, { lat: NaN, lng: 1, name: '', near: '' }, { lat: 1, lng: 1, name: 'Gate' }]) expect(isGate(x)).toBe(false);
  });
});

describe('gateName', () => {
  it('goes by the road, when that is known', () => {
    expect(gateName('Marine Parade Rd')).toBe('Gate on Marine Parade Rd');
    expect(gateName(null)).toBe('Your gate');
  });
});

describe('gateNews', () => {
  it('says how much shorter, or that it is not', () => {
    expect(gateNews(4)).toContain('4 min shorter');
    expect(gateNews(0)).toContain('no shorter');
    expect(gateNews(null)).toContain('next time');
  });
});
