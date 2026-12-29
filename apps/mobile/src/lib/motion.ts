import { Easing } from 'react-native';

/** How long things take to move, in milliseconds. */
export const QUICK_MS = 160;
export const MOVE_MS = 260;
export const SCREEN_MS = 340;
/** The map of a stop, following what is on it. */
export const SPOT_MS = 700;
/** The same map, keeping up with a bus it already shows: slowly, as the bus creeps along. */
export const FOLLOW_MS = 2500;
/** Close in on a bus: one short move after another, so that they run together. */
export const CHASE_MS = 1000;

/** Off at once, then settling gently. */
export const SETTLE = Easing.bezier(0.2, 0.8, 0.2, 1);

/**
 * How one screen gives way to the next. push and pop: sideways, deeper in and back out. rise and sink: up over
 * what was there, and back down off it. fade: in place.
 */
export type Move = 'push' | 'pop' | 'rise' | 'sink' | 'fade';

export type HomeStage = 'loading' | 'home' | 'planner' | 'ride' | 'result' | 'pack' | 'welcome';

export function homeMove(from: HomeStage, to: HomeStage): Move {
  // The pack comes and goes on its own, and its sticker carries over to the others. The welcome fades from its dark ground.
  if (from === 'loading' || from === 'pack' || from === 'welcome') return 'fade';
  if (to === 'home') return 'sink';
  if (to === 'planner' || to === 'ride') return 'rise';
  return 'fade';
}
