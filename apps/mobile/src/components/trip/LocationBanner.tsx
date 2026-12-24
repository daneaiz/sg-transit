import { StyleSheet, View } from 'react-native';
import { theme } from '@transport/shared';
import { usePalette } from '../../hooks/usePalette';
import { openSettings } from '../../lib/openSettings';
import type { LocationState } from '../../lib/tripLocation';
import { Button } from '../ui/Button';
import { Text } from '../ui/Text';

/** Asks for the location a trip needs. Nothing once it is allowed. */
export function LocationBanner({ state, onAllow }: { state: LocationState; onAllow(): void }) {
  const p = usePalette();
  if (state === 'granted' || state === 'unknown') return null;
  const { message, action, onPress } = {
    ask: {
      message:
        "Trips use your location while the app is open to know when your bus starts moving and which stop you're at. It's only used to plan your trip and is not saved.",
      action: 'Allow location',
      onPress: onAllow,
    },
    denied: { message: 'Location is off, so trips earn no XP.', action: 'Open Settings', onPress: openSettings },
    imprecise: {
      message: 'Turn on Precise Location so trips can tell when your bus moves.',
      action: 'Open Settings',
      onPress: openSettings,
    },
  }[state];
  return (
    <View style={[styles.box, { backgroundColor: p.panel }]}>
      <Text style={[styles.message, { color: p.ink }]}>{message}</Text>
      <Button small label={action} onPress={onPress} />
    </View>
  );
}

const styles = StyleSheet.create({
  box: { marginBottom: 12, padding: 14, borderRadius: theme.radius, gap: 12 },
  message: { fontSize: 15, lineHeight: 20 },
});
