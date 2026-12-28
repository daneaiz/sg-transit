import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, type StyleProp, type ViewStyle } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { MOVE_MS, QUICK_MS, SETTLE } from '../../lib/motion';

type Look = {
  /** How far below its place it starts; negative for above. With Reduce Motion on it only fades. */
  from?: number;
  style?: StyleProp<ViewStyle>;
};

/** Fades its content in, once, as it is mounted. Give it a new key to have it happen again. */
export function Appear({ children, from = 8, delay = 0, style, pointerEvents }: Look & { children: ReactNode; delay?: number; pointerEvents?: 'box-none' }) {
  const still = useReducedMotion();
  const [at] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const run = Animated.timing(at, { toValue: 1, duration: MOVE_MS, delay, easing: SETTLE, useNativeDriver: true });
    run.start();
    return () => run.stop();
  }, [at, delay]);
  const translateY = at.interpolate({ inputRange: [0, 1], outputRange: [still ? 0 : from, 0] });
  return <Animated.View pointerEvents={pointerEvents} style={[style, { opacity: at, transform: [{ translateY }] }]}>{children}</Animated.View>;
}

/** Fades its content in when it is given some, and out when that becomes null. For what lies over a screen. */
export function Reveal({ children, from = 8, style, pointerEvents }: Look & {
  children: ReactNode | null; pointerEvents?: 'none' | 'box-none';
}) {
  const still = useReducedMotion();
  const shown = children !== null;
  const [at] = useState(() => new Animated.Value(0));
  // What was there stays while it fades out.
  const [kept, setKept] = useState(children);
  if (shown && kept !== children) setKept(children);
  useEffect(() => {
    const run = Animated.timing(at, {
      toValue: shown ? 1 : 0, duration: shown ? MOVE_MS : QUICK_MS, easing: SETTLE, useNativeDriver: true,
    });
    run.start(({ finished }) => {
      if (finished && !shown) setKept(null);
    });
    return () => run.stop();
  }, [at, shown]);
  if (kept === null) return null;
  const translateY = at.interpolate({ inputRange: [0, 1], outputRange: [still ? 0 : from, 0] });
  return (
    <Animated.View pointerEvents={shown ? pointerEvents : 'none'} style={[style, { opacity: at, transform: [{ translateY }] }]}>
      {kept}
    </Animated.View>
  );
}

/** Bounces its content when `on` becomes true. */
export function Pop({ on, by = 1.25, children }: { on: boolean; by?: number; children: ReactNode }) {
  const still = useReducedMotion();
  const [size] = useState(() => new Animated.Value(1));
  const was = useRef(on);
  useEffect(() => {
    if (on && !was.current && !still) {
      size.setValue(by);
      Animated.spring(size, { toValue: 1, speed: 14, bounciness: 14, useNativeDriver: true }).start();
    }
    was.current = on;
  }, [on, by, still, size]);
  return <Animated.View style={{ transform: [{ scale: size }] }}>{children}</Animated.View>;
}
