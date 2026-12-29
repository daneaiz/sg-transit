// Which way the phone is facing, for the arrow on the rider's dot.

export type CompassReading = { trueHeading: number; magHeading: number; /** 0 when it is more than 50 degrees out, up to 3. */ accuracy: number };

/** Degrees clockwise from north, or null when the compass cannot say. */
export function facingOf({ trueHeading, magHeading, accuracy }: CompassReading): number | null {
  if (accuracy < 1) return null;
  // True north is below 0 until the phone knows where it is.
  const at = trueHeading >= 0 ? trueHeading : magHeading;
  return at >= 0 ? at % 360 : null;
}

/** The same direction as `to`, as the nearest number to `from`: from 350 to 10 is 370, not back through 180. */
export const shortWay = (from: number, to: number): number => from + ((((to - from + 180) % 360) + 360) % 360) - 180;

/** A hand is never quite still, and nor is a compass. */
const SHAKE = 2;

/** Whether the phone has turned far enough for the map to turn along, or the compass has come or gone. */
export const turnedEnough = (from: number | null, to: number | null): boolean =>
  from === null || to === null ? from !== to : Math.abs(shortWay(from, to) - from) >= SHAKE;

/**
 * Which way a direction on the ground points on the screen, in degrees clockwise from straight up. bearing: the way the
 * map is turned. pitch: how far it leans back, which flattens the ground and so pulls directions to the sides.
 */
export function onScreen(facing: number, bearing: number, pitch: number): number {
  const turn = ((facing - bearing) * Math.PI) / 180;
  return (Math.atan2(Math.sin(turn), Math.cos(turn) * Math.cos((pitch * Math.PI) / 180)) * 180) / Math.PI;
}
