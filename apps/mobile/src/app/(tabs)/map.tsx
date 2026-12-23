import Constants, { ExecutionEnvironment } from 'expo-constants';
import type { ComponentType } from 'react';
import { StyleSheet, Text, View, useColorScheme } from 'react-native';
import { theme } from '@transport/shared';
import { AlertBanner } from '../../components/AlertBanner';

// Expo Go has no MapLibre native code, and importing MapLibre there crashes at load.
// Load the map only in our own builds; in Expo Go the tab explains instead.
const inExpoGo = Constants.executionEnvironment === ExecutionEnvironment.StoreClient;
const StopMap: ComponentType | null = inExpoGo
  ? null
  : // eslint-disable-next-line @typescript-eslint/no-require-imports
    require('../../components/StopMap').default;

export default function MapTab() {
  const p = useColorScheme() === 'dark' ? theme.dark : theme.light;
  if (StopMap) return <StopMap />;
  return (
    <View style={[styles.fill, { backgroundColor: p.bg }]}>
      <AlertBanner />
      <View style={styles.center}>
        <Text style={[styles.title, { color: p.ink }]}>The map needs the full app</Text>
        <Text style={[styles.body, { color: p.mute }]}>
          You're using the Expo Go preview, which can't show the map. Use Nearby or search to find
          stops.
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 8 },
  title: { fontSize: 18, fontWeight: '700', textAlign: 'center' },
  body: { fontSize: 15, textAlign: 'center' },
});
