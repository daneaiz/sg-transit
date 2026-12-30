import story from './lightStory.json';
import { pieces } from './welcome';

/** small: the island. across: a trip over it. ask: where to first, and may the app know where the phone is. */
export type StoryStep = 'small' | 'across' | 'ask';

const way = [...story.bus, ...story.train.slice(1)];
const parts = pieces(way);
/** How many of the pieces are by bus. The rest are by train. */
const byBus = story.bus.length - 1;

/** The island and what is drawn on it, for a phone 390 points wide. Made by scripts/build-light-story.mjs. */
export const STORY = {
  width: story.width,
  height: story.height,
  way,
  /** How far along each point of the way is, from 0 to 1. */
  along: [...parts.map((s) => s.from), 1],
  bus: parts.slice(0, byBus),
  train: parts.slice(byBus),
  /** How far along the bus gives way to the train. */
  change: parts[byBus].from,
  start: way[0],
  end: way[way.length - 1],
  lines: story.lines.map(({ code, line }) => ({ code, pieces: pieces(line) })),
};
