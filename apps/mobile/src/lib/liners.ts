/** Said after "Where to?", one at a time. Short enough to fit beside it: 24 letters at most. */
export const LINERS = [
  "Let's go on a quest! 🧙",
  'Nyala ready to go 🐾',
  'To Bedok, and beyond! 🚀',
  'Which side is best side? 🧭',
];

/** Said on Start a trip quest until a place is typed. Two lines on a small phone. */
export const QUEST_LINERS = [
  'Light up stops and stations along the way. How many can you get? ✨',
  "Every stop you pass lights up. Gotta light 'em all! 💡",
  "Your map's looking a bit dark. Let's fix that 🔦",
  'New stops, new XP. Where shall we wander? 🗺️',
  'Take the long way. More stops to light up 😏',
  'Somewhere out there, a bus stop is waiting for you 🥹',
  'Go forth, brave commuter, and light the realm! ⚔️',
  "Got a stop you've never been to? Today's the day 🚏",
];

/** The same on Plan a trip, in the light app. */
export const PLAN_LINERS = ['Type a place, a bus stop or a postal code. We’ll sort out the rest.'];

/**
 * Picks one of the lines by chance, never the same one twice in a row. Made once, outside the screen, so that it
 * remembers the last one when the screen loads again. random: from 0 up to 1.
 */
export function picker(lines: string[], random: () => number = Math.random): () => string {
  let last: number | null = null;
  return () => {
    last = last === null
      ? Math.floor(random() * lines.length)
      : (last + 1 + Math.floor(random() * (lines.length - 1))) % lines.length;
    return lines[last];
  };
}
