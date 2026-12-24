import { StyleSheet, View } from 'react-native';
import { theme } from '@transport/shared';
import { Text } from '../ui/Text';

/** A short message over the top of the map, such as "New stop! 🎉 +3 XP". Shows while text is set. */
export function Toast({ text }: { text: string | null }) {
  if (!text) return null;
  return (
    <View pointerEvents="none" style={styles.wrap} accessibilityLiveRegion="polite">
      <View style={styles.toast}><Text style={styles.text}>{text}</Text></View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', top: 12, left: 0, right: 0, alignItems: 'center' },
  toast: { backgroundColor: theme.accent, borderRadius: 6, paddingHorizontal: 14, paddingVertical: 8 },
  text: { color: theme.onAccent, fontWeight: '700', fontSize: 16 },
});
