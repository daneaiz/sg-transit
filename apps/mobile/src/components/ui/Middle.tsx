import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

/**
 * Decoration laid out from the middle of what this is placed in, where left: 0 and top: 0 is that middle. Not done
 * with left: '50%': in a parent that has no size of its own, a phone takes that as half of the screen.
 */
export function Middle({ children }: { children: ReactNode }) {
  return (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.over}>
      <View style={styles.point}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  over: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  point: { width: 0, height: 0 },
});
