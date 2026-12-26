import type { ServiceRow } from '@transport/shared';
import { nextPerService } from './nextPerService';

const NOW = 1_000_000;
const bus = (offsetMs: number | null) => ({ eta: new Date(NOW + (offsetMs ?? -120_000)).toISOString(), load: 'SEA', wheelchair: false, type: 'SD' });
const row = (service: string, operating: boolean, next: unknown[]): ServiceRow => ({ service, operating, next } as unknown as ServiceRow);

describe('nextPerService', () => {
  it('returns first label per operating service', () => {
    const r = nextPerService([row('12', true, [bus(120_000), bus(600_000)])], NOW);
    expect(r).toHaveLength(1);
    expect(r[0].service).toBe('12');
    expect(r[0].label).toBeTruthy();
  });
  it('skips non-operating services', () => expect(nextPerService([row('7', false, [])], NOW)).toEqual([]));
  it('drops services with no estimate', () => expect(nextPerService([row('9', true, [bus(null)])], NOW)).toEqual([]));
  it('uses first non-null label', () => {
    const r = nextPerService([row('9', true, [bus(null), bus(300_000)])], NOW);
    expect(r).toHaveLength(1);
    expect(r[0].label).toBe('5 min');
  });
  it('puts the soonest first and says which row each came from', () => {
    const rows = [row('7', true, [bus(480_000)]), row('8', false, []), row('63', true, [bus(30_000)]), row('155', true, [bus(120_000)])];
    expect(nextPerService(rows, NOW)).toEqual([
      { index: 2, service: '63', label: 'Arr' },
      { index: 3, service: '155', label: '2 min' },
      { index: 0, service: '7', label: '8 min' },
    ]);
  });
});
