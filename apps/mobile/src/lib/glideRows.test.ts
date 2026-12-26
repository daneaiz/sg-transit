import { firstRows, nextRows } from './glideRows';

const items = (keys: string) => [...keys].map((key) => ({ key }));
const look = (rows: { key: string; on: boolean }[]) => rows.map((r) => (r.on ? r.key : `(${r.key})`)).join('');

it('keeps a row that is gone where it was, off', () => {
  const rows = nextRows(firstRows(items('abcd')), items('acd'));
  expect(look(rows)).toBe('a(b)cd');
  expect(look(nextRows(rows, items('cd')))).toBe('(a)(b)cd');
  expect(look(nextRows(rows, items('abcd')))).toBe('abcd');
});

it('tells rows that came later from the first', () => {
  const rows = nextRows(firstRows(items('ab')), items('xab'));
  expect(rows.map((r) => r.first)).toEqual([false, true, true]);
});
