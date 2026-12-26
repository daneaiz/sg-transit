import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Animated, PanResponder, Pressable, StyleSheet, View, type PanResponderGestureState, type ScrollViewInstance } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { usePalette } from '../../hooks/usePalette';
import { MOVE_MS, SCREEN_MS, SETTLE } from '../../lib/motion';
import { DRAWER, drawerSizes, restingScroll } from '../../lib/stopDrawer';

/** Dragged this much of the way, or flicked, it goes the rest by itself. */
const ENOUGH = 0.25;
const FLICK = 0.5;
/** Moved less than this, a touch is a tap. */
const TAP_PX = 6;
const PULL_PX = 40;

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
  const letGo = useRef(0);
  const [content, setContent] = useState(0);
  const [open, setOpen] = useState(false);
  const { height, travel } = drawerSizes(room, content);
  const canOpen = travel > 0;
  const rest = restingScroll(from, content, height);

  /** 0 closed, 1 open. */
  const [at] = useState(() => new Animated.Value(0));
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

  // What the touch handlers go by. They stay the same ones throughout, so that a drag never loses them halfway.
  const now = useRef({ open, travel, still });
  useEffect(() => {
    now.current = { open, travel, still };
  }, [open, travel, still]);

  const { settle, whole, handle } = useMemo(() => {
    const go = (to: boolean) => {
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
    // Open, the rows scroll instead.
    return { settle: go, whole: drags('closed'), handle: drags('open') };
  }, [at]);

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

  const toggle = canOpen ? () => {
    // In a browser, the end of a drag counts as a click too.
    if (Date.now() - letGo.current > 100) settle(!open);
  } : undefined;
  return (
    <Animated.View
      {...whole.panHandlers}
      style={[
        styles.drawer,
        { height, backgroundColor: p.bg, transform: [{ translateY: at.interpolate({ inputRange: [0, 1], outputRange: [travel, 0] }) }] },
      ]}
    >
      <View {...handle.panHandlers}>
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
        onScrollEndDrag={(e) => {
          if (open && e.nativeEvent.contentOffset.y < -PULL_PX) settle(false);
        }}
      >
        <Animated.View style={{ transform: [{ translateY: shift }] }}>
          <Pressable
            accessible={false}
            onPress={toggle}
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

/** The drawer's rows fading out above what is under it. Goes at the bottom of the drawer's parent, after it. */
export function DrawerFade() {
  const { bg } = usePalette();
  return <View pointerEvents="none" style={[styles.fade, { backgroundImage: `linear-gradient(${bg}00, ${bg})` }]} />;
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
  content: { paddingBottom: DRAWER.fade },
  fade: { position: 'absolute', left: 0, right: 0, bottom: 0, height: DRAWER.fade },
});
