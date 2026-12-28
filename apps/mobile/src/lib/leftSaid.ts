/** What the bubble over a bus that left says. since: about when it did. Both in ms since the epoch. */
export function leftSaid(since: number, now: number): string {
  const min = Math.round((now - since) / 60_000);
  return min < 1 ? 'Left just now' : `Left ~${min} ${min === 1 ? 'min' : 'mins'} ago`;
}
