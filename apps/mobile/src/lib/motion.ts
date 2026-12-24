import { Easing } from 'react-native';

/** How long things take to move, in milliseconds. */
export const QUICK_MS = 160;
export const MOVE_MS = 260;
export const SCREEN_MS = 340;

/** Off at once, then settling gently. */
export const SETTLE = Easing.bezier(0.2, 0.8, 0.2, 1);

/**
 * How one screen gives way to the next. push and pop: sideways, deeper in and back out. rise and sink: up over
 * what was there, and back down off it. fade: in place.
 */
export type Move = 'push' | 'pop' | 'rise' | 'sink' | 'fade';

export type HomeStage = 'loading' | 'home' | 'planner' | 'ride' | 'result';

export function homeMove(from: HomeStage, to: HomeStage): Move {
  if (from === 'loading') return 'fade';
  if (to === 'planner') return 'push';
  if (to === 'home') return from === 'planner' ? 'pop' : 'sink';
  if (to === 'ride') return 'rise';
  return 'fade';
}
