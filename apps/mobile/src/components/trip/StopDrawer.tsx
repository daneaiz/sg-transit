import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Animated, Pressable, StyleSheet, View, type ScrollViewInstance } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { usePalette } from '../../hooks/usePalette';
import { usePullUp } from '../../hooks/usePullUp';
import { MOVE_MS, SETTLE } from '../../lib/motion';
import { DRAWER, drawerSizes, restingScroll } from '../../lib/stopDrawer';
import { FADE } from '../ui/FootFade';

/**
 * What comes next on the trip, over the foot of the map: a few rows until it is tapped or pulled up, then all of
 * them, to scroll through. Lies at the bottom of its parent, whose height is `room`.
 */
export function StopDrawer({ room, from, children }: {
  room: number;
  /** How far down its content it starts while closed: where the rider is. */
  from: number;
  children: ReactNode;
}) {
  const p = usePalette();
  const still = useReducedMotion();
  const scroll = useRef<ScrollViewInstance>(null);
  const [content, setContent] = useState(0);
  const { height, travel } = drawerSizes(room, content);
  const canOpen = travel > 0;
  const { open, at, whole, handle, slide, toggle, pulled } = usePullUp(travel);
  const rest = restingScroll(from, content, height);

  const [scrolled] = useState(() => new Animated.Value(0));
  const [start] = useState(() => new Animated.Value(from));
  /** Closed, the rows are moved so that `from` is at the top, wherever they are scrolled to. Open, scrolling alone moves them. */
  const shift = useMemo(
    () => Animated.multiply(Animated.subtract(scrolled, start), at.interpolate({ inputRange: [0, 1], outputRange: [1, 0] })),
    [scrolled, start, at],
  );
  const onScroll = useMemo(
    () => Animated.event([{ nativeEvent: { contentOffset: { y: scrolled } } }], { useNativeDriver: true }),
    [scrolled],
  );

  // Closed, it follows the rider.
  useEffect(() => {
    const run = Animated.timing(start, { toValue: from, duration: still ? 0 : MOVE_MS, easing: SETTLE, useNativeDriver: true });
    run.start();
    return () => run.stop();
  }, [start, from, still]);
  // Ready to open where the rider is. The rows stay put on screen while this moves them underneath.
  useEffect(() => {
    if (!open) scroll.current?.scrollTo({ y: rest, animated: !still });
  }, [open, rest, still]);

  return (
    <Animated.View
      {...whole}
      style={[
        styles.drawer,
        { height, backgroundColor: p.bg }, slide,
      ]}
    >
      <View {...handle}>
        <Pressable
          onPress={toggle}
          disabled={!canOpen}
          accessible={canOpen}
          accessibilityRole="button"
          accessibilityLabel={open ? 'Show fewer stops' : 'Show all stops'}
          accessibilityState={{ expanded: open }}
          style={styles.top}
        >
          <View style={[styles.handle, { backgroundColor: p.mute, opacity: canOpen ? 1 : 0 }]} />
        </Pressable>
      </View>
      <Animated.ScrollView
        ref={scroll}
        style={styles.list}
        scrollEnabled={open}
        showsVerticalScrollIndicator={open}
        scrollEventThrottle={16}
        onScroll={onScroll}
        // Pulled down from the top of the list: put away.
        onScrollEndDrag={(e) => pulled(e.nativeEvent.contentOffset.y)}
      >
        <Animated.View style={{ transform: [{ translateY: shift }] }}>
          <Pressable
            accessible={false}
            onPress={canOpen ? toggle : undefined}
            onLayout={(e) => setContent(e.nativeEvent.layout.height)}
            style={styles.content}
          >
            {children}
          </Pressable>
        </Animated.View>
      </Animated.ScrollView>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  drawer: {
    // Not selectable, so that dragging on the words moves the drawer.
    position: 'absolute', left: 0, right: 0, bottom: 0, overflow: 'hidden', userSelect: 'none',
    borderTopLeftRadius: DRAWER.radius, borderTopRightRadius: DRAWER.radius,
  },
  top: { height: DRAWER.top, alignItems: 'center', paddingTop: 10 },
  handle: { width: 36, height: 4, borderRadius: 2 },
  list: { flex: 1 },
  content: { paddingBottom: FADE },
});
