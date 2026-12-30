import { STORY } from './lightStory';

it('rides on from the bus to the train without a gap', () => {
  const last = STORY.bus[STORY.bus.length - 1];
  expect(last.to).toBeCloseTo(STORY.train[0].from);
  expect(last.x + Math.cos(last.turn) * last.length).toBeCloseTo(STORY.train[0].x, 1);
  expect(last.y + Math.sin(last.turn) * last.length).toBeCloseTo(STORY.train[0].y, 1);
  expect(STORY.change).toBeGreaterThan(0.1);
  expect(STORY.change).toBeLessThan(0.5);
});

it('goes from the east to the west', () => {
  expect(STORY.start[0]).toBeGreaterThan(300);
  expect(STORY.end[0]).toBeLessThan(130);
  expect(STORY.along).toHaveLength(STORY.way.length);
  expect([...STORY.along].sort((a, b) => a - b)).toEqual(STORY.along);
});

it('keeps every line on the picture', () => {
  for (const { pieces } of STORY.lines) {
    expect(pieces.length).toBeGreaterThan(0);
    for (const { x, y } of pieces) {
      expect(x > 0 && x < STORY.width && y > 0 && y < STORY.height).toBe(true);
    }
  }
});
