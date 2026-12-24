import { StyleSheet, Text, View } from 'react-native';
import { theme } from '@transport/shared';

/** A short message over the top of the screen, such as "+3 new stop". Shows while text is set. */
export function Toast({ text }: { text: string | null }) {
  if (!text) return null;
  return (
    <View pointerEvents="none" style={styles.wrap} accessibilityLiveRegion="polite">
      <View style={styles.toast}>
        <Text style={styles.text}>{text}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', top: 12, left: 0, right: 0, alignItems: 'center' },
  toast: { backgroundColor: theme.highlight, borderRadius: 999, paddingHorizontal: 16, paddingVertical: 8 },
  text: { color: theme.onAccent, fontWeight: '800', fontSize: 16 },
});
