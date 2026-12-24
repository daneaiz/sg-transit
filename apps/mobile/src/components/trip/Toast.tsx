import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { theme } from '@transport/shared';
import { MOVE_MS } from '../../lib/motion';
import { Text } from '../ui/Text';

/** A new object for every message, so the same words twice in a row are two messages. */
type ToastMessage = { text: string };

const STAY_MS = 2000;
const LEAVE_MS = 180;
/** Far enough up to be out of sight behind the edge it drops from. */
const DROP = 56;
/** Where a message still showing is pulled up to, so the next one is seen to land too. */
const AGAIN = 0.6;

/**
 * A short message over the top of the map, such as "New stop! 🎉 +3 XP". It drops in from the edge above with a
 * small bounce, stays to be read, then slides back up. With Reduce Motion on it fades in and out in place.
 */
export function Toast({ toast, onGone }: { toast: ToastMessage | null; /** Must not change between renders. */ onGone(): void }) {
  const still = useReducedMotion();
  const [down] = useState(() => new Animated.Value(0));
  const showing = useRef(false);

  useEffect(() => {
    if (!toast) return;
    down.setValue(showing.current ? AGAIN : 0);
    showing.current = true;
    if (still) Animated.timing(down, { toValue: 1, duration: MOVE_MS, useNativeDriver: true }).start();
    else Animated.spring(down, { toValue: 1, speed: 18, bounciness: 9, useNativeDriver: true }).start();
    const leave = setTimeout(() => {
      Animated.timing(down, { toValue: 0, duration: LEAVE_MS, easing: Easing.in(Easing.quad), useNativeDriver: true })
        .start(({ finished }) => {
          // Cut short by the next message, which is showing by now.
          if (!finished) return;
          showing.current = false;
          onGone();
        });
    }, STAY_MS);
    return () => {
      clearTimeout(leave);
      down.stopAnimation();
    };
  }, [toast, still, down, onGone]);

  if (!toast) return null;
  const opacity = down.interpolate({ inputRange: [0, AGAIN], outputRange: [0, 1], extrapolate: 'clamp' });
  const translateY = down.interpolate({ inputRange: [0, 1], outputRange: [still ? 0 : -DROP, 0] });
  return (
    <View pointerEvents="none" style={styles.wrap} accessibilityLiveRegion="polite">
      <Animated.View style={[styles.toast, { opacity, transform: [{ translateY }] }]}>
        <Text style={styles.text}>{toast.text}</Text>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  // Cuts the message off at the edge it drops from, so it never covers the header.
  wrap: { position: 'absolute', top: 0, left: 0, right: 0, paddingTop: 12, paddingBottom: 12, alignItems: 'center', overflow: 'hidden' },
  toast: { backgroundColor: theme.accent, borderRadius: 6, paddingHorizontal: 14, paddingVertical: 8 },
  text: { color: theme.onAccent, fontWeight: '700', fontSize: 16 },
});
