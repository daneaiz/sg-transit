import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, PanResponder, type PanResponderGestureState } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { SCREEN_MS, SETTLE } from '../lib/motion';
import { play } from '../lib/sounds';

/** Dragged this much of the way, or flicked, it goes the rest by itself. */
const ENOUGH = 0.25;
const FLICK = 0.5;
/** Moved less than this, a touch is a tap. */
const TAP_PX = 6;
/** Pulled down this far past the top of its list, a drawer is put away. */
const PULL_PX = 40;

/**
 * A drawer that is pulled up over a map, and back down. travel: how far it slides between closed and open.
 * whole: for all of it, which moves it while closed. handle: for its top, which moves it while open, as its list scrolls then.
 */
export function usePullUp(travel: number) {
  const still = useReducedMotion();
  const letGo = useRef(0);
  const [open, setOpen] = useState(false);
  /** 0 closed, 1 open. */
  const [at] = useState(() => new Animated.Value(0));

  // What the touch handlers go by. They stay the same ones throughout, so that a drag never loses them halfway.
  const now = useRef({ open, travel, still });
  useEffect(() => {
    now.current = { open, travel, still };
  }, [open, travel, still]);

  const { settle, whole, handle } = useMemo(() => {
    const go = (to: boolean) => {
      if (to && !now.current.open) play('drawer');
      setOpen(to);
      const duration = now.current.still ? 0 : SCREEN_MS;
      Animated.timing(at, { toValue: to ? 1 : 0, duration, easing: SETTLE, useNativeDriver: true }).start();
    };
    let began = 0;
    const dragged = (dy: number) => Math.min(Math.max(began - dy / Math.max(now.current.travel, 1), 0), 1);
    // Taps go to what is inside.
    const drags = (when: 'open' | 'closed') => {
      const takes = (_: unknown, g: PanResponderGestureState) =>
        now.current.travel > 0 && now.current.open === (when === 'open')
        && Math.abs(g.dy) > TAP_PX && Math.abs(g.dy) > Math.abs(g.dx);
      return PanResponder.create({
        onMoveShouldSetPanResponder: takes,
        onMoveShouldSetPanResponderCapture: takes,
        onPanResponderGrant: () => {
          began = now.current.open ? 1 : 0;
          at.stopAnimation((v) => { began = v; });
        },
        onPanResponderMove: (_, g) => at.setValue(dragged(g.dy)),
        onPanResponderRelease: (_, g) => {
          letGo.current = Date.now();
          if (Math.abs(g.vy) > FLICK) go(g.vy < 0);
          else go(dragged(g.dy) > (now.current.open ? 1 - ENOUGH : ENOUGH));
        },
        onPanResponderTerminate: () => go(now.current.open),
      });
    };
    return { settle: go, whole: drags('closed'), handle: drags('open') };
  }, [at]);

  return {
    open, at, settle, whole: whole.panHandlers, handle: handle.panHandlers,
    slide: { transform: [{ translateY: at.interpolate({ inputRange: [0, 1], outputRange: [travel, 0] }) }] },
    toggle: () => {
      // In a browser, the end of a drag counts as a click too.
      if (Date.now() - letGo.current > 100) settle(!open);
    },
    /** For where its list is let go. */
    pulled: (y: number) => {
      if (open && y < -PULL_PX) settle(false);
    },
  };
}
