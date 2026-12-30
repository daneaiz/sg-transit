import { keptText } from './kept';

const none = { stops: 0, buses: 0, trips: 0, places: 0, shortcuts: 0, recent: false };

it.each([
  [none, null],
  [{ ...none, recent: true }, 'recent searches'],
  [{ ...none, buses: 1, recent: true }, '1 bus'],
  [{ ...none, stops: 3, trips: 1, shortcuts: 2 }, '3 stops, 1 trip and 2 shortcuts'],
])('%j: %s', (kept, text) => expect(keptText(kept)).toBe(text));
