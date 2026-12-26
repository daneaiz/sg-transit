/** The drawer of stops on the ride screen. `closed` shows its top and four rows, the last fading out. */
export const DRAWER = { top: 28, closed: 184, radius: 18, fade: 48, /** The map left above it when open, for the distance. */ strip: 48 };

/**
 * How tall the drawer is, and how far it slides between closed and open. No taller than its content, which counts
 * the room for the fade. Content that all shows while closed leaves nothing to open.
 */
export function drawerSizes(room: number, content: number): { height: number; travel: number } {
  const height = Math.round(Math.max(Math.min(room - DRAWER.strip, DRAWER.top + content), DRAWER.closed));
  return { height, travel: height - DRAWER.closed };
}

/** Where the list is scrolled to as the drawer opens: `from` at its top, or as near as the end of the list lets it. */
export const restingScroll = (from: number, content: number, height: number): number =>
  Math.max(Math.min(from, content - (height - DRAWER.top)), 0);

/** The first stop showing while closed: where the rider is, but the last three stay together. */
export const firstShown = (current: number, stops: number): number => Math.max(Math.min(current, stops - 3), 0);
