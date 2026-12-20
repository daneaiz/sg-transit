import { resolveOrigin } from './origin';

const place = { building: 'Ion Orchard', address: '2 Orchard Turn', postcode: '238801', lat: 1.304, lng: 103.832 };
const sg = { lat: 1.3, lng: 103.8 };
const sf = { lat: 37.77, lng: -122.42 };

describe('resolveOrigin', () => {
  it('ignores a San Francisco device with no place', () => expect(resolveOrigin(null, sf)).toEqual({ kind: 'none' }));
  it('uses a Singapore device', () => expect(resolveOrigin(null, sg)).toEqual({ kind: 'device', point: sg }));
  it('place wins over a San Francisco device', () =>
    expect(resolveOrigin(place, sf)).toEqual({ kind: 'place', point: { lat: 1.304, lng: 103.832 }, label: 'Ion Orchard' }));
  it('place wins over a Singapore device', () => expect(resolveOrigin(place, sg).kind).toBe('place'));
  it('no device and no place is none', () => expect(resolveOrigin(null, null)).toEqual({ kind: 'none' }));
  it('place works with no device', () => expect(resolveOrigin(place, null).kind).toBe('place'));
  it('label falls back to address when building is empty', () => {
    const r = resolveOrigin({ ...place, building: '' }, null);
    expect(r.kind === 'place' && r.label).toBe('2 Orchard Turn');
  });
});
