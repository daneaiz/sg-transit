/** How a map lies: how far in, which way is up, in degrees clockwise from north, and how far it leans back. */
export type Lie = { zoom: number; bearing: number; pitch: number };

/** Turned or leaning less than this looks straight. */
const STRAIGHT = 1;

/** Whether a map is turned away from north, or leans back. */
export const isTurned = ({ bearing, pitch }: Pick<Lie, 'bearing' | 'pitch'>): boolean =>
  Math.abs(((((bearing + 180) % 360) + 360) % 360) - 180) >= STRAIGHT || pitch >= STRAIGHT;

/**
 * What sets a map straight, north up, where it is. ios: MapLibre keeps the eye as high there as the zoom would be for the lean it had
 * before, which would come out closer in.
 */
export const northUp = ({ zoom, pitch }: Pick<Lie, 'zoom' | 'pitch'>, ios: boolean): Lie =>
  ({ bearing: 0, pitch: 0, zoom: ios ? zoom + Math.log2(Math.cos((pitch * Math.PI) / 180)) : zoom });
