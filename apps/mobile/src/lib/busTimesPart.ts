export type BusPart = 'nearby' | 'map' | 'saved';

// Kept for as long as the app runs, so Bus times reopens on the part last used.
let current: BusPart = 'nearby';

export const getPart = (): BusPart => current;

export function setPart(part: BusPart): void {
  current = part;
}
