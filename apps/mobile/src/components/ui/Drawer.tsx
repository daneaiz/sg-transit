import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Animated, Modal, PanResponder, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { usePalette } from '../../hooks/usePalette';

/** Dragged down this far, or flicked, the drawer closes. */
const CLOSE_PX = 80;
const FLICK = 0.8;

/** Slides up over the screen. Mounted only while open. Dragging on `top`, or tapping outside, closes it. */
export function Drawer({ name, top, children, onClose }: {
  /** What it holds, for "Close side quests". */
  name: string;
  top: ReactNode;
  children?: ReactNode;
  onClose(): void;
}) {
  const p = usePalette();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const [y] = useState(() => new Animated.Value(height));
  const closing = useRef(false);

  useEffect(() => {
    Animated.timing(y, { toValue: 0, duration: 240, useNativeDriver: true }).start();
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

  return (
    <Modal transparent visible animationType="fade" onRequestClose={close} statusBarTranslucent>
      <View style={styles.fill}>
        <Pressable onPress={close} accessibilityRole="button" accessibilityLabel={`Close ${name}`} style={styles.scrim} />
        <Animated.View
          accessibilityViewIsModal
          style={[
            styles.drawer,
            { maxHeight: height * 0.75, paddingBottom: insets.bottom + 12, backgroundColor: p.bg, transform: [{ translateY: y }] },
          ]}
        >
          <View {...pan.panHandlers} style={styles.top}>
            <View style={[styles.handle, { backgroundColor: p.mute }]} />
            {top}
          </View>
          {children}
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  scrim: { ...StyleSheet.absoluteFill, backgroundColor: '#152238a6' },
  drawer: { position: 'absolute', left: 0, right: 0, bottom: 0, borderTopLeftRadius: 18, borderTopRightRadius: 18 },
  // Not selectable, so that dragging on the words moves the drawer.
  top: { paddingHorizontal: 20, paddingBottom: 14, userSelect: 'none' },
  handle: { alignSelf: 'center', width: 36, height: 4, borderRadius: 2, marginTop: 10, marginBottom: 18 },
});
