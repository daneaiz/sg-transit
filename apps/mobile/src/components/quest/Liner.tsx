import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { theme } from '@transport/shared';
import { useMode } from '../../hooks/useSettings';
import { LINERS, nextLiner } from '../../lib/liners';
import { Text } from '../ui/Text';

// Outlives the screen, so coming back to it never shows the same line again.
let last: number | null = null;

function pick() {
  last = nextLiner(last);
  return last;
}

/** A line of fun beside "Where to?": a new one each time the screen loads, and it stays put until the next. */
export function Liner() {
  const mode = useMode();
  const [at] = useState(pick);
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.liner}>
      <Text
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.8}
        // Softer than the label. The button is navy in light mode and near white in dark.
        style={[styles.text, { color: mode === 'dark' ? theme.light.mute : theme.light.edge }]}
      >
        {LINERS[at]}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  liner: { flex: 1 },
  text: { fontSize: 15 },
});
