/** Said after "Where to?", one at a time. Short enough to fit beside it: 22 letters at most. */
export const LINERS = [
  'Whither, brave knight? ⚔️',
  'Kopi first, then go ☕',
  'Thy chariot awaits 🐎',
  'Anywhere but work 🙃',
  'Arr, set sail, matey! 🏴‍☠️',
  'Go where, makan? 🍜',
  'Speak, weary traveller 🧙',
  'The couch can wait 🛋️',
  'Beam me up, uncle 🖖',
  'Got plan or anyhow? 🤔',
  'Your seat is waiting 💺',
  'Jalan jalan time 🚶',
  'To Bedok, and beyond! 🚀',
  'The game is afoot 🔍',
];

/** The one after `last`, picked by chance but never the same one twice in a row. roll: from 0 up to 1. */
export function nextLiner(last: number | null, roll = Math.random()): number {
  if (last === null) return Math.floor(roll * LINERS.length);
  return (last + 1 + Math.floor(roll * (LINERS.length - 1))) % LINERS.length;
}
