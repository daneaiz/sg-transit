import { Animated, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { usePalette } from '../hooks/usePalette';
import { usePullUp } from '../hooks/usePullUp';
import { DRAWER } from '../lib/stopDrawer';
import { PlacesTabs } from './PlacesTabs';
import { Text } from './ui/Text';

const HEADING = { line: 22, below: 4 };
/** While closed: its handle, the heading, the tabs, and two places. The bottom of the screen shows a little of the next. */
const CLOSED = DRAWER.top + HEADING.line + HEADING.below + 46 + 184;
/** The map left above it when open, with the button on it. */
export const STRIP = 76;

/** How much of the bottom of the screen it covers while closed. */
export const usePlacesHeight = () => CLOSED + useSafeAreaInsets().bottom;

/**
 * The places along a stop's buses, over the foot of its map: a few until it is tapped or pulled up.
 * Lies at the bottom of its parent, whose height is `room`.
 */
export function PlacesDrawer({ stop, room }: { stop: string; room: number }) {
  const p = usePalette();
  const insets = useSafeAreaInsets();
  const closed = usePlacesHeight();
  const height = Math.max(room - STRIP, closed);
  const pull = usePullUp(height - closed);
  const { open, whole, slide, toggle } = pull;
  return (
    <Animated.View {...whole} style={[styles.drawer, { height, backgroundColor: p.bg }, slide]}>
      <PlacesTabs
        stop={stop} pull={pull} foot={insets.bottom + 12}
        above={
          <>
            <Pressable
              onPress={toggle} accessibilityRole="button" accessibilityState={{ expanded: open }}
              accessibilityLabel={open ? 'Show fewer places' : 'Show more places'} style={styles.top}
            >
              <View style={[styles.handle, { backgroundColor: p.mute }]} />
            </Pressable>
            {/* A tap on the words moves the drawer too. */}
            <Text
              onPress={toggle} suppressHighlighting accessibilityRole="header" numberOfLines={1}
              style={[styles.heading, { color: p.ink }]}
            >
              Where buses from this stop take you
            </Text>
          </>
        }
      />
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
  heading: { paddingHorizontal: 20, paddingBottom: HEADING.below, fontSize: 17, lineHeight: HEADING.line, fontWeight: '600' },
  handle: { width: 36, height: 4, borderRadius: 2 },
});
