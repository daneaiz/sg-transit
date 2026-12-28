import { inSingapore, type Point } from '@transport/shared';
import { boundsOf } from './mapData';
import { fitCamera, northOf, WORLD } from './rideView';

/** Room for the pin above the stop, for the rider's dot at any edge, and for the credit below. */
const EDGE = { side: 48, top: 50, bottom: 38 };

/** What the way back and the button for the full map cover, from each side and down from the clock. */
const BUTTONS = { left: 104, right: 60, down: 48 };

/** How far a pin, over the stop or the bus, and the rider's dot reach from their place on the map. */
const PIN = { side: 20, up: 48 };
const DOT = { side: 14, up: 14 };

/** The bubble over a bus that left. */
export const SAID = { width: 148, height: 38 };

type Size = { width: number; height: number };
type Padding = { top: number; right: number; bottom: number; left: number };

/**
 * Where to look to see a stop, the rider too when they are in Singapore, and the bus to come when it is known. top: covered by the clock, with the way back
 * and the button for the full map below it in the corners. 0 when nothing lies on the map. way: a line to keep in the picture too.
 * said: a bus with a bubble over it, which gets the room it needs.
 */
export function spotView(stop: Point, me: Point | null, size: Size, top: number, bus: Point | null = null, way: Point[] = [], said: Point | null = null) {
  const shown: [Point, typeof PIN][] = [[stop, PIN]];
  if (me && inSingapore(me)) shown.push([me, DOT]);
  if (bus) shown.push([bus, PIN]);
  const bounds = boundsOf([...shown.map(([at]) => at), ...way]);
  const look = (padding: Padding) => ({
    ...fitCamera(bounds, size.width - padding.left - padding.right, size.height - padding.top - padding.bottom), padding,
  });
  const usual = look({ top: top + EDGE.top, right: EDGE.side, bottom: EDGE.bottom, left: EDGE.side });
  if (said) {
    const { x, y } = placeOf(said, usual, size), side = SAID.width / 2 + 4, up = top + EDGE.top + SAID.height;
    if (y >= up && x >= side && x <= size.width - side) return usual;
    return look({ top: up, right: side, bottom: EDGE.bottom, left: side });
  }

  const clear = ([at, reach]: (typeof shown)[number]) => {
    const { x, y } = placeOf(at, usual, size);
    return y - reach.up >= top + BUTTONS.down || (x - reach.side >= BUTTONS.left && x + reach.side <= size.width - BUTTONS.right);
  };
  if (!top || shown.every(clear)) return usual;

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
