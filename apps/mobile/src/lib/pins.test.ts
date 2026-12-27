import type { ServiceRow } from '@transport/shared';
import { isPinned, pinsToToggle, splitPinned } from './pins';

const row = (service: string, destination?: string): ServiceRow => ({
  service, destination, operator: '', next: [], operating: true,
});

describe('pins', () => {
  it('pins one bus at one stop only', () => {
    const rows = [row('40', '84009'), row('61', '10009')];
    const pins = pinsToToggle([], '70201', rows[0], rows);
    expect(isPinned(pins, '70201', rows[0], rows)).toBe(true);
    expect(isPinned(pins, '70201', rows[1], rows)).toBe(false);
    expect(isPinned(pins, '01059', rows[0], rows)).toBe(false);
  });
  it('does not mix up 63 and 63M', () => {
    const rows = [row('63', 'A'), row('63M', 'A')];
    expect(isPinned(['70201|63|A'], '70201', rows[1], rows)).toBe(false);
  });
  it('tells the two directions of one service apart', () => {
    const rows = [row('155', '52009'), row('155', '84009')];
    const pins = pinsToToggle([], '70201', rows[1], rows);
    expect(rows.map((r) => isPinned(pins, '70201', r, rows))).toEqual([false, true]);
  });
  it('keeps a pin when the bus stops running or ends somewhere else', () => {
    const pins = ['70201|40|84009'];
    expect(isPinned(pins, '70201', row('40'), [row('40')])).toBe(true);
    expect(isPinned(pins, '70201', row('40', '1'), [row('40', '1')])).toBe(true);
  });
  it('unpins everything that covers the row', () => {
    const pins = ['70201|155|52009', '70201|155|84009', '70201|40|1'];
    expect(pinsToToggle(pins, '70201', row('155'), [row('155')])).toEqual(pins.slice(0, 2));
  });
});

describe('splitPinned', () => {
  const split = (pins: number[]) => splitPinned([1, 2, 3, 4, 5], (n) => pins.includes(n));
  it('sets pinned items apart, keeps the order and marks the last one', () => {
    expect(split([2, 4])).toEqual({
      block: [{ item: 2, pin: false }, { item: 4, pin: true }],
      rest: [1, 3, 5].map((item) => ({ item, pin: false })),
    });
  });
  it('marks the only pinned item', () => {
    expect(split([3]).block).toEqual([{ item: 3, pin: true }]);
  });
  it('marks nothing when nothing is pinned', () => {
    expect(split([])).toEqual({ block: [], rest: [1, 2, 3, 4, 5].map((item) => ({ item, pin: false })) });
  });
});
