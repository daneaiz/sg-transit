import { DRAWER, drawerSizes, firstShown, restingScroll } from './stopDrawer';

test('opens to just under the top of the map, or as far as its stops need', () => {
  expect(drawerSizes(560, 2000)).toEqual({ height: 560 - DRAWER.strip, travel: 560 - DRAWER.strip - DRAWER.closed });
  expect(drawerSizes(560, 250)).toEqual({ height: 278, travel: 94 });
});

test('stays shut when all shows already, when nothing is measured yet, and when there is no room', () => {
  for (const [room, content] of [[560, 150], [560, 0], [0, 0], [200, 2000]]) {
    expect(drawerSizes(room, content)).toEqual({ height: DRAWER.closed, travel: 0 });
  }
});

test('opens where the rider is, not past the end', () => {
  expect(restingScroll(380, 2000, 500)).toBe(380);
  expect(restingScroll(1900, 2000, 500)).toBe(2000 - (500 - DRAWER.top));
  expect(restingScroll(38, 200, 500)).toBe(0);
});

test('starts at the stop last reached, keeping the last three together', () => {
  expect(firstShown(0, 37)).toBe(0);
  expect(firstShown(12, 37)).toBe(12);
  expect(firstShown(36, 37)).toBe(34);
  expect(firstShown(1, 2)).toBe(0);
});
