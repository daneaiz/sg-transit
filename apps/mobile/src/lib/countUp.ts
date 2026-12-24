/** How long a total takes to count up from 0. */
export const COUNT_MS = 1200;

/** What a total counting up shows `ms` after it started: quick at first, slowing as it lands. */
export function countAt(total: number, ms: number): number {
  const t = Math.min(Math.max(ms / COUNT_MS, 0), 1);
  return Math.round(total * (1 - (1 - t) ** 3));
}
