import { inSingapore, type Point } from '@transport/shared';
import { boundsOf } from './mapData';
import { fitCamera } from './rideView';

/** Room for the pin above the stop, for the rider's dot at any edge, and for the credit below. */
const EDGE = { side: 48, top: 50, bottom: 26 };

/** Where to look to see a stop, and the rider too when they are in Singapore. top: covered by the clock and the way back. */
export function spotView(stop: Point, me: Point | null, size: { width: number; height: number }, top: number) {
  const padding = { top: top + EDGE.top, right: EDGE.side, bottom: EDGE.bottom, left: EDGE.side };
  const bounds = boundsOf(me && inSingapore(me) ? [stop, me] : [stop]);
  return { ...fitCamera(bounds, size.width - EDGE.side * 2, size.height - padding.top - padding.bottom), padding };
}
