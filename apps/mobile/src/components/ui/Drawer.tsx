import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Animated, BackHandler, Modal, PanResponder, Platform, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { usePalette } from '../../hooks/usePalette';
import { SCREEN_MS, SETTLE } from '../../lib/motion';
import { play } from '../../lib/sounds';

/** Dragged down this far, or flicked, the drawer closes. */
const CLOSE_PX = 80;
const FLICK = 0.8;

/** The gap left under what a drawer starts `below`. */
const PEEK = 24;

/** Slides up over the screen. Mounted only while open. Dragging on `top`, or tapping outside, closes it. */
export function Drawer({ name, top, children, below, closing: asked, onClose }: {
  /** What it holds, for "Close side quests". */
  name: string;
  top: ReactNode;
  children?: ReactNode;
  /**
   * Rises to just under this far down its parent, which is dimmed all over like behind any other drawer. It is then
   * part of the screen, so a screen opened from it lies over it and comes back to it.
   */
  below?: number;
  /** Set to have it slide away. */
  closing?: boolean;
  /** It has slid away. */
  onClose(): void;
}) {
  const p = usePalette();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const [y] = useState(() => new Animated.Value(height));
  const closing = useRef(false);

  useEffect(() => {
    play('drawer');
    Animated.timing(y, { toValue: 0, duration: SCREEN_MS, easing: SETTLE, useNativeDriver: true }).start();
  }, [y]);

  const { close, pan } = useMemo(() => {
    const slideOut = () => {
      if (closing.current) return;
      closing.current = true;
      Animated.timing(y, { toValue: height, duration: 200, useNativeDriver: true }).start(onClose);
    };
    return {
      close: slideOut,
      pan: PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onPanResponderMove: (_, g) => y.setValue(Math.max(0, g.dy)),
        onPanResponderRelease: (_, g) => {
          if (g.dy > CLOSE_PX || g.vy > FLICK) slideOut();
          else Animated.spring(y, { toValue: 0, useNativeDriver: true }).start();
        },
        onPanResponderTerminate: () => Animated.spring(y, { toValue: 0, useNativeDriver: true }).start(),
      }),
    };
  }, [y, height, onClose]);

  useEffect(() => {
    if (asked) close();
  }, [asked, close]);

  // A Modal hears Android's back button by itself. Left alone while another screen lies on top.
  const inPlace = below !== undefined;
  useFocusEffect(
    useCallback(() => {
      if (!inPlace || Platform.OS !== 'android') return;
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        close();
        return true;
      });
      return () => sub.remove();
    }, [inPlace, close]),
  );

  const layers = (
    <>
      <Animated.View style={[styles.scrim, { opacity: y.interpolate({ inputRange: [0, height], outputRange: [1, 0], extrapolate: 'clamp' }) }]}>
        <Pressable onPress={close} accessibilityRole="button" accessibilityLabel={`Close ${name}`} style={styles.fill} />
      </Animated.View>
      <Animated.View
        accessibilityViewIsModal
        onAccessibilityEscape={close}
        style={[
          styles.drawer,
          inPlace ? { top: below + PEEK } : { maxHeight: height * 0.75 },
          { paddingBottom: inPlace ? 0 : insets.bottom + 12, backgroundColor: p.bg, transform: [{ translateY: y }] },
        ]}
      >
        <View {...pan.panHandlers} style={styles.top}>
          {/* A screen reader cannot drag, nor reach what is outside. */}
          <View
            accessible
            accessibilityRole="button"
            accessibilityLabel={`Close ${name}`}
            onAccessibilityTap={close}
            style={[styles.handle, { backgroundColor: p.mute }]}
          />
          {top}
        </View>
        {children}
      </Animated.View>
    </>
  );
  if (inPlace) return <View style={styles.inPlace}>{layers}</View>;
  return (
    <Modal transparent visible animationType="none" onRequestClose={close} statusBarTranslucent>
      <View style={styles.fill}>{layers}</View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  // Over everything else its parent holds, whatever their own layers.
  inPlace: { ...StyleSheet.absoluteFill, zIndex: 10, elevation: 10, overflow: 'hidden' },
  scrim: { ...StyleSheet.absoluteFill, backgroundColor: '#152238a6' },
  drawer: { position: 'absolute', left: 0, right: 0, bottom: 0, borderTopLeftRadius: 18, borderTopRightRadius: 18 },
  // Not selectable, so that dragging on the words moves the drawer.
  top: { paddingHorizontal: 20, paddingBottom: 14, userSelect: 'none' },
  handle: { alignSelf: 'center', width: 36, height: 4, borderRadius: 2, marginTop: 10, marginBottom: 18 },
});
