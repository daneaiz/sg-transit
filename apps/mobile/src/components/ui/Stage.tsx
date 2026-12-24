import { useEffect, useState, type ReactNode } from 'react';
import { Animated, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { MOVE_MS, SCREEN_MS, SETTLE, type Move } from '../../lib/motion';

type Showing<K> = { id: K; from: K | null; move: Move; /** From 0 to 1 as the move is made. */ at: Animated.Value };

/**
 * Shows one of several screens, and moves from one to the next. The one leaving is still drawn, by `render`, until
 * the move is over, so it must be able to draw without what it showed being current. With Reduce Motion on, every
 * move is a fade.
 */
export function Stage<K extends string>({ id, move, render }: {
  id: K;
  move(from: K, to: K): Move;
  render(id: K): ReactNode;
}) {
  const still = useReducedMotion();
  const { width } = useWindowDimensions();
  const [now, setNow] = useState<Showing<K>>(() => ({ id, from: null, move: 'fade', at: new Animated.Value(1) }));
  // A value of its own for each move, so the new screen is first drawn where the move starts.
  if (now.id !== id) setNow({ id, from: now.id, move: still ? 'fade' : move(now.id, id), at: new Animated.Value(0) });

  useEffect(() => {
    if (now.from === null) return;
    const run = Animated.timing(now.at, {
      toValue: 1, duration: now.move === 'fade' ? MOVE_MS : SCREEN_MS, easing: SETTLE, useNativeDriver: true,
    });
    run.start(({ finished }) => {
      if (finished) setNow((was) => (was === now ? { ...was, from: null } : was));
    });
    return () => run.stop();
  }, [now]);

  // Every move sets the same things, held still where it does not need them, so nothing is left over from the last.
  const look = (opacity: [number, number], x: [number, number], y: [number, number], zIndex = 0) => {
    const between = (outputRange: [number, number]) => now.at.interpolate({ inputRange: [0, 1], outputRange });
    return { zIndex, opacity: between(opacity), transform: [{ translateX: between(x) }, { translateY: between(y) }] };
  };
  const aside = -width * 0.3;
  const coming = {
    push: look([1, 1], [width, 0], [0, 0]),
    pop: look([1, 1], [aside, 0], [0, 0]),
    rise: look([0, 1], [0, 0], [56, 0]),
    sink: look([1, 1], [0, 0], [0, 0]),
    fade: look([0, 1], [0, 0], [0, 0]),
  }[now.move];
  const going = {
    push: look([1, 1], [0, aside], [0, 0]),
    pop: look([1, 1], [0, width], [0, 0], 1),
    rise: look([1, 1], [0, 0], [0, 0]),
    sink: look([1, 0], [0, 0], [0, 56], 1),
    fade: look([1, 1], [0, 0], [0, 0]),
  }[now.move];

  return (
    <View style={styles.stage}>
      {(now.from === null ? [now.id] : [now.from, now.id]).map((key) => {
        const leaving = key !== now.id;
        return (
          <Animated.View
            key={key}
            pointerEvents={leaving ? 'none' : 'auto'}
            accessibilityElementsHidden={leaving}
            importantForAccessibility={leaving ? 'no-hide-descendants' : 'auto'}
            style={[StyleSheet.absoluteFill, leaving ? going : coming]}
          >
            {render(key)}
          </Animated.View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({ stage: { flex: 1, overflow: 'hidden' } });
