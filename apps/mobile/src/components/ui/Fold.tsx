import { useEffect, useState, type ReactNode } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { MOVE_MS, SETTLE } from '../../lib/motion';

/**
 * Makes room for its content when it is given some, and closes up when that becomes null, so what is around it glides.
 * `already`: starts open, for what was there from the start.
 */
export function Fold({ children, already = false }: { children: ReactNode | null; already?: boolean }) {
  const still = useReducedMotion();
  const shown = children !== null;
  const [open] = useState(() => new Animated.Value(already ? 1 : 0));
  const [height, setHeight] = useState(0);
  const measured = height > 0;
  // What was there stays while it folds away.
  const [kept, setKept] = useState(children);
  if (shown && kept !== children) setKept(children);
  useEffect(() => {
    if (!measured) return;
    // Its height moves what is around it, which the native driver cannot do.
    const run = Animated.timing(open, { toValue: shown ? 1 : 0, duration: still ? 0 : MOVE_MS, easing: SETTLE, useNativeDriver: false });
    run.start(({ finished }) => {
      if (finished && !shown) setKept(null);
    });
    return () => run.stop();
  }, [open, shown, measured, still]);
  if (kept === null) return null;
  // Takes its own height until that is known.
  const free = already && !measured;
  return (
    <Animated.View
      pointerEvents={shown ? 'auto' : 'none'}
      style={[styles.fold, !free && { opacity: open, height: open.interpolate({ inputRange: [0, 1], outputRange: [0, height] }) }]}
    >
      <View onLayout={(e) => setHeight(e.nativeEvent.layout.height)} style={!free && styles.content}>{kept}</View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  fold: { overflow: 'hidden' },
  // Out of the flow, to keep its own height however far it is folded. In the flow, a phone (not a browser) measures it no
  // taller than the fold: 0 while closed, so it would never open.
  content: { position: 'absolute', top: 0, left: 0, right: 0 },
});
