import { BADGES, badgeLevel, type Badge, type Collection } from '@transport/shared';

const kmText = (km: number) => (Number.isInteger(km) ? km.toLocaleString('en-SG') : km.toFixed(1));

/** What each badge counts, one and many. */
const NOUNS: Record<string, [one: string, many: string]> = {
  first: ['trip', 'trips'], regular: ['trip', 'trips'], explore: ['stop', 'stops'], buff: ['bus', 'buses'],
  line: ['line', 'lines'], both: ['trip', 'trips'], km50: ['km', 'km'], haul: ['km', 'km'], quick: ['change', 'changes'],
  free: ['ride', 'rides'], early: ['trip', 'trips'], owl: ['trip', 'trips'], rain: ['day', 'days'],
  fly: ['trip', 'trips'], tree: ['stop', 'stops'],
};

/** Badges about one trip's best: earned in one go, so there is nothing to count down. */
const BEST = ['haul', 'quick'];

/** "25 stops". */
export function amount(b: Badge, n: number): string {
  const [one, many] = NOUNS[b.id];
  return `${kmText(n)} ${n === 1 ? one : many}`;
}

/** The next level to earn, null once there is none. */
export function nextLevel(b: Badge, c: Collection): { level: number; at: number; how: string } | null {
  const level = badgeLevel(b, c.badges) + 1;
  return level > b.levels.length ? null : { level, ...b.levels[level - 1] };
}

/** How far along the next level is. text: null for a level earned in a single step. Null once every level is earned. */
export function badgeProgress(b: Badge, c: Collection): { share: number; text: string | null } | null {
  const next = nextLevel(b, c);
  if (!next) return null;
  const at = b.count(c);
  const share = Math.min(at / next.at, 1);
  if (next.at === 1) return { share, text: null };
  if (BEST.includes(b.id)) return { share, text: at > 0 ? `Your best so far: ${amount(b, at)}` : 'None so far' };
  return { share, text: `${amount(b, at)} done, ${kmText(Math.max(0, next.at - at))} to go` };
}

/** What is left before the next level, to lead into "to earn the ... sticker". */
export function todo(b: Badge, c: Collection): string {
  const next = nextLevel(b, c)!;
  if (next.at === 1 || BEST.includes(b.id)) return next.how;
  const left = next.at - b.count(c);
  const more = (one: string, many = `${one}s`) => `${left} more ${left === 1 ? one : many}`;
  switch (b.id) {
    case 'km50': return `${left.toFixed(1)} km more`;
    case 'buff': return more('new bus service');
    case 'line': return more('MRT line');
    case 'both': return more('trip by bus and MRT', 'trips by bus and MRT');
    case 'free': return more('ride with no destination', 'rides with no destination');
    case 'early': return more('trip before 7\u00a0am', 'trips before 7\u00a0am');
    case 'owl': return more('trip after 10\u00a0pm', 'trips after 10\u00a0pm');
    case 'rain': return more('day of riding', 'days of riding');
    default: return more(...NOUNS[b.id]);
  }
}

/** How many stickers are held, and how many there are. */
export const stickerCount = (c: Collection) => ({
  held: BADGES.reduce((sum, b) => sum + badgeLevel(b, c.badges), 0),
  all: BADGES.reduce((sum, b) => sum + b.levels.length, 0),
});

/** How far along to show under its sticker. Null when not started, or when there is nothing to count: one step, or one trip's best. */
export function barShare(b: Badge, c: Collection): number | null {
  const progress = BEST.includes(b.id) ? null : badgeProgress(b, c);
  return progress?.text && progress.share > 0 ? progress.share : null;
}

/** A badge as a sticker to give out, at the level it reached. */
export type EarnedSticker = { badge: Badge; level: number };

/** The badges among keys just earned, each once, at its highest level. */
export const earnedBadges = (keys: string[]): EarnedSticker[] =>
  BADGES.map((badge) => ({ badge, level: badgeLevel(badge, keys) })).filter((e) => e.level > 0);

/** One sticker already held, picked at random, to open from a pack again. random: from 0 up to 1. Null when none is held. */
export function heldSticker(keys: string[], random: () => number = Math.random): EarnedSticker | null {
  const held = earnedBadges(keys);
  return held[Math.floor(random() * held.length)] ?? null;
}

/**
 * What to say around a sticker pack. index: the sticker shown, or null while the pack is closed. replay: it holds a
 * sticker the rider has already. label: what a tap on that sticker does, for screen readers.
 */
export function packWords(stickers: EarnedSticker[], index: number | null, replay = false): { title: string; text: string; hint: string; label: string } {
  const count = stickers.length;
  if (index === null) {
    const text = replay ? 'One of yours, just for fun' : count > 1 ? `${count} stickers inside. What a trip!` : 'You earned it on that trip';
    return { title: 'Ooh, a sticker pack!', text, hint: 'Tap to tear it open', label: '' };
  }
  const { badge, level } = stickers[index];
  const more = count - 1 - index;
  const name = level > 1 ? `${badge.name}, level ${level}` : badge.name;
  return {
    title: name,
    text: CHEERS[badge.id][level - 1],
    hint: more > 0 ? `${more} more to go. Tap for the next one` : replay ? 'Tap to put it back' : `Tap to add ${count > 1 ? 'them' : 'it'} to your stickers`,
    label: `${name} sticker. ${more > 0 ? 'Show the next one' : 'Open Stickers'}`,
  };
}

/** What to say when each level is earned. */
export const CHEERS: Record<string, string[]> = {
  first: ['One trip down, a whole island to go 🏁'],
  regular: [
    '5 trips! Bus uncles know you now 😎',
    '50 trips! Your usual seat misses you already.',
    '200 trips! At this point, the bus waits for you 🫡',
  ],
  explore: [
    '25 stops lit. Nice start, explorer 📍',
    '100 stops lit. Tourists should be asking you for directions.',
    '500 stops lit! Is there anywhere you haven\'t been? 🗺️',
  ],
  buff: [
    '10 different buses. You\'re a collector now 🚌',
    '50 different buses. Who needs a car?',
    '150 different buses! You could write the guidebook 📖',
  ],
  line: [
    'First MRT line, done. Mind the gap 🚇',
    '3 MRT lines. Halfway to the full rainbow.',
    'All 6 MRT lines! That\'s the full rainbow 🌈',
  ],
  both: [
    'Bus and train in one trip. Smooth.',
    '10 trips by bus and train. Best of both worlds.',
    '50 trips by bus and train! Transfers fear you 💪',
  ],
  km50: [
    '50 km ridden. That\'s about one Singapore, end to end.',
    '250 km ridden. And you never had to find parking.',
    '1,000 km ridden! Your seat has your shape now 💺',
  ],
  haul: [
    '10 km in one trip. Hope you got a seat 💺',
    '20 km in one trip. Did you finish your podcast? 🎧',
    '40 km in one trip! That\'s most of the island in one go 🏝️',
  ],
  quick: [
    'You changed and made it. Easy.',
    'Two changes, one trip. Look at you go.',
    'Three changes in one trip! We lost count. You didn\'t 🤯',
  ],
  free: [
    'No destination, no problem 🧭',
    '10 rides to nowhere in particular. Respect.',
    '50 rides with no plan! Not all who wander are lost 🧭',
  ],
  early: [
    'Up before 7\u00a0am? The sun says good morning 🌅',
    '10 early trips. The kopi uncle knows your order ☕',
    '50 early trips! Roosters set their clocks by you 🐓',
  ],
  owl: [
    'Out after 10\u00a0pm. The night is young 🦉',
    '10 late trips. Sleep is for weekends.',
    '50 late trips! Please go to bed 😴',
  ],
  rain: [
    '7 different days. That\'s a habit now.',
    '30 different days. Nothing stops you, not even the aircon.',
    '100 different days! Rain or shine, you ride ☔',
  ],
  fly: ['You took the train to Changi. So, where to? ✈️'],
  tree: ['Gardens by the Bay, lit. As it should be 🌴'],
};
