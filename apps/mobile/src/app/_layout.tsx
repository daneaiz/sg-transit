import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { View } from 'react-native';
import { FONT_FILES } from '../lib/fonts';
import { usePalette } from '../hooks/usePalette';

export default function RootLayout() {
  const p = usePalette();
  const [loaded, failed] = useFonts(FONT_FILES);
  // The app works without its fonts, so a failure does not hold it up.
  if (!loaded && !failed) return <View style={{ flex: 1, backgroundColor: p.bg }} />;
  return (
    <>
      <StatusBar style="auto" />
      {/* Each screen draws its own top. */}
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: p.bg } }}>
        <Stack.Screen name="index" options={{ title: 'Quest' }} />
        <Stack.Screen name="bus-times" options={{ title: 'Bus times' }} />
        <Stack.Screen name="my-stops" options={{ title: 'My Stops' }} />
        <Stack.Screen name="stop/[code]" options={{ title: 'Bus stop' }} />
        <Stack.Screen name="ride/[stop]/[service]" options={{ title: 'Just ride' }} />
        <Stack.Screen name="stats" options={{ title: 'Stats' }} />
      </Stack>
    </>
  );
}
