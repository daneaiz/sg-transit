/** Which of `count` pages, each `width` wide, fills most of the screen when scrolled to x. Pulled past an end, it is the last one there. */
export const pageAt = (x: number, width: number, count: number): number =>
  (width > 0 ? Math.min(count - 1, Math.max(0, Math.round(x / width))) : 0);
