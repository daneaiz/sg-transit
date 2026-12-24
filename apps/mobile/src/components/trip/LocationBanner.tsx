import { Linking, Pressable, StyleSheet, Text, View, useColorScheme } from 'react-native';
import { theme } from '@transport/shared';
import type { LocationState } from '../../lib/tripLocation';

const openSettings = () => void Linking.openSettings();

export function LocationBanner({ state, onAllow }: { state: LocationState; onAllow(): void }) {
  const p = useColorScheme() === 'dark' ? theme.dark : theme.light;
  if (state === 'granted' || state === 'unknown') return null;
  const { message, action, onPress } = {
    ask: {
      message:
        "Trips use your location while the app is open to know when your bus starts moving and which stop you're at. It's only used to plan your trip and is not saved.",
      action: 'Allow location',
      onPress: onAllow,
    },
    denied: { message: 'Location is off. Trips earn no points', action: 'Open Settings', onPress: openSettings },
    imprecise: {
      message: 'Turn on Precise Location so trips can tell when your bus moves',
      action: 'Open Settings',
      onPress: openSettings,
    },
  }[state];
  return (
    <View style={[styles.box, { backgroundColor: p.panel, borderColor: theme.highlight }]}>
      <Text style={{ color: p.ink }}>{message}</Text>
      <Pressable onPress={onPress} accessibilityRole="button" style={styles.button}>
        <Text style={styles.buttonText}>{action}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { margin: 12, padding: 12, borderRadius: theme.radius, borderWidth: 1, gap: 8 },
  button: {
    alignSelf: 'flex-start',
    backgroundColor: theme.accent,
    borderRadius: theme.radius,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  buttonText: { color: theme.onAccent, fontWeight: '700' },
});
