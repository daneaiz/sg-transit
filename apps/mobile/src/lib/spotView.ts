import { inSingapore, type Point } from '@transport/shared';
import { boundsOf } from './mapData';
import { fitCamera, northOf, WORLD } from './rideView';

/** Room for the pin above the stop, for the rider's dot at any edge, and for the credit below. */
const EDGE = { side: 48, top: 50, bottom: 26 };

/** What the way back and the button for the full map cover, from each side and down from the clock. */
const BUTTONS = { left: 104, right: 60, down: 48 };

/** How far the pin, and the rider's dot, reach from their place on the map. */
const PIN = { side: 20, up: 48 };
const DOT = { side: 14, up: 14 };

type Size = { width: number; height: number };
type Padding = { top: number; right: number; bottom: number; left: number };

/**
 * Where to look to see a stop, and the rider too when they are in Singapore. top: covered by the clock, with the way back
 * and the button for the full map below it in the corners. 0 when nothing lies on the map.
 */
export function spotView(stop: Point, me: Point | null, size: Size, top: number) {
  const known = me && inSingapore(me) ? me : null;
  const bounds = boundsOf(known ? [stop, known] : [stop]);
  const look = (padding: Padding) => ({
    ...fitCamera(bounds, size.width - padding.left - padding.right, size.height - padding.top - padding.bottom), padding,
  });
  const usual = look({ top: top + EDGE.top, right: EDGE.side, bottom: EDGE.bottom, left: EDGE.side });

  const clear = (at: Point, reach: typeof PIN) => {
    const { x, y } = placeOf(at, usual, size);
    return y - reach.up >= top + BUTTONS.down || (x - reach.side >= BUTTONS.left && x + reach.side <= size.width - BUTTONS.right);
  };
  if (!top || (clear(stop, PIN) && (!known || clear(known, DOT)))) return usual;

  // Below the buttons or between them, whichever stays closer.
  const below = look({ ...usual.padding, top: top + BUTTONS.down + PIN.up });
  const between = look({ ...usual.padding, left: BUTTONS.left + PIN.side, right: BUTTONS.right + PIN.side });
  return below.zoom >= between.zoom ? below : between;
}

/** Where a place is on the map's picture, in points from its top left. */
export function placeOf(at: Point, view: { center: [number, number]; zoom: number; padding: Padding }, size: Size): { x: number; y: number } {
  const { center: [lng, lat], padding } = view;
  const across = WORLD * 2 ** view.zoom;
  return {
    x: (padding.left + size.width - padding.right) / 2 + ((at.lng - lng) / 360) * across,
    y: (padding.top + size.height - padding.bottom) / 2 - (northOf(at.lat) - northOf(lat)) * across,
  };
}
