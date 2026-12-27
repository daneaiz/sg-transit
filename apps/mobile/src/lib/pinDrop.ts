import { MOVE_MS } from './motion';

/**
 * up: how far above its stop the pin is, in points. ms: how long getting there takes. next: when the step after starts.
 * lands: it has just hit the ground.
 */
export type PinStep = { up: number; shown: boolean; ms: number; next: number; lands?: true };

/** Long enough for the map to have the pin out of sight at the top before it falls. */
const HOLD_MS = 80;

const FALL: PinStep[] = [
  { up: 20, shown: false, ms: 0, next: HOLD_MS },
  // The map slows every move down at its end. Going up again before that makes it a landing.
  { up: 0, shown: true, ms: 270, next: 200 },
  { up: 3, shown: true, ms: 120, next: 100, lands: true },
  { up: 0, shown: true, ms: 160, next: 0 },
];

/** With Reduce Motion on. */
const FADE_IN: PinStep[] = [
  { up: 0, shown: false, ms: 0, next: HOLD_MS },
  { up: 0, shown: true, ms: MOVE_MS, next: 0 },
];

export const pinSteps = (still: boolean) => (still ? FADE_IN : FALL);

/** What a step adds to the look of the pin. The map itself does the moving. */
export function pinStepLook({ up, shown, ms }: PinStep) {
  return {
    iconTranslate: [0, -up] as [number, number],
    iconTranslateAnchor: 'viewport' as const,
    iconTranslateTransition: { duration: ms, delay: 0 },
    iconOpacity: shown ? 1 : 0,
    iconOpacityTransition: { duration: Math.min(ms, 160), delay: 0 },
  };
}
