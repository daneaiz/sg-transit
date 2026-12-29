import { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Easing, Keyboard, StyleSheet, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { theme } from '@transport/shared';
import { usePalette } from '../../hooks/usePalette';
import { MOVE_MS } from '../../lib/motion';
import { Press } from '../ui/Press';
import { Text } from '../ui/Text';

/** A new object for every message, so the same words twice in a row are two messages. */
export type ToastMessage = { text: string; /** Adds a button that calls this. */ undo?(): void };

const STAY_MS = 2000;
/** Long enough to reach for the button. */
const STAY_UNDO_MS = 4500;
const LEAVE_MS = 180;
/** Far enough up to be out of sight behind the edge it drops from. */
const DROP = 56;
/** Where a message still showing is pulled up to, so the next one is seen to land too. */
const AGAIN = 0.6;

/**
 * A short message over the top of the map, such as "New stop! 🎉 +3 XP". It drops in from the edge above with a
 * small bounce, stays to be read, then slides back up. With Reduce Motion on it fades in and out in place.
 *
 * `low`: at the bottom of its parent instead, rising from there, or from the keyboard; `inset` is what to stay clear
 * of. It is then navy, as yellow is for XP.
 */
export function Toast({ toast, low, navy = low, inset = 0, onGone }: {
  toast: ToastMessage | null; low?: boolean; /** Not about XP. */ navy?: boolean; inset?: number; /** Must not change between renders. */ onGone(): void;
}) {
  const p = usePalette();
  const still = useReducedMotion();
  const [down] = useState(() => new Animated.Value(0));
  const showing = useRef(false);

  const leave = useCallback(() => {
    Animated.timing(down, { toValue: 0, duration: LEAVE_MS, easing: Easing.in(Easing.quad), useNativeDriver: true })
      .start(({ finished }) => {
        // Cut short by the next message, which is showing by now.
        if (!finished) return;
        showing.current = false;
        onGone();
      });
  }, [down, onGone]);

  useEffect(() => {
    if (!toast) return;
    down.setValue(showing.current ? AGAIN : 0);
    showing.current = true;
    if (still) Animated.timing(down, { toValue: 1, duration: MOVE_MS, useNativeDriver: true }).start();
    else Animated.spring(down, { toValue: 1, speed: 18, bounciness: 9, useNativeDriver: true }).start();
    const timer = setTimeout(leave, toast.undo ? STAY_UNDO_MS : STAY_MS);
    return () => {
      clearTimeout(timer);
      down.stopAnimation();
    };
  }, [toast, still, down, leave]);

  if (!toast) return null;
  const { text, undo } = toast;
  const opacity = down.interpolate({ inputRange: [0, AGAIN], outputRange: [0, 1], extrapolate: 'clamp' });
  const translateY = down.interpolate({ inputRange: [0, 1], outputRange: [still ? 0 : low ? DROP : -DROP, 0] });
  const keyboard = low ? Keyboard.metrics?.()?.height ?? 0 : 0;
  const ink = navy ? p.onButton : theme.onAccent;
  return (
    <View
      pointerEvents={undo ? 'box-none' : 'none'}
      style={[styles.wrap, low ? { bottom: Math.max(inset, keyboard) } : styles.high]}
      accessibilityLiveRegion="polite"
    >
      <Animated.View style={[styles.toast, { backgroundColor: navy ? p.button : theme.accent, opacity, transform: [{ translateY }] }]}>
        <Text style={[styles.text, { color: ink }]}>{text}</Text>
        {undo ? (
          <Press
            onPress={() => {
              undo();
              leave();
            }}
            accessibilityRole="button"
            hitSlop={6}
            style={styles.undo}
          >
            <Text style={[styles.undoText, { color: ink }]}>Undo</Text>
          </Press>
        ) : null}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  // Cuts the message off at the edge it comes from, so it never covers the header or the buttons.
  wrap: { position: 'absolute', left: 0, right: 0, paddingHorizontal: 20, paddingVertical: 12, alignItems: 'center', overflow: 'hidden' },
  high: { top: 0 },
  toast: { flexDirection: 'row', alignItems: 'center', gap: 16, borderRadius: 6, paddingHorizontal: 14, paddingVertical: 8 },
  text: { flexShrink: 1, fontWeight: '700', fontSize: 16 },
  undo: { minHeight: 32, justifyContent: 'center' },
  undoText: { fontSize: 16, fontWeight: '600', textDecorationLine: 'underline' },
});
