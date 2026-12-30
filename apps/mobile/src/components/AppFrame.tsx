import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { AlertTaps } from './AlertTaps';
import { FONT_FILES, ICON_FONTS } from '../lib/fonts';
import { usePalette } from '../hooks/usePalette';
import { useMode, useSettingsReady } from '../hooks/useSettings';

/** What every screen sits in. home: the first one's name, read out on the way back to it. children: screens that only one of the apps has. */
export function AppFrame({ home, children }: { home: string; children?: ReactNode }) {
  const p = usePalette();
  const [loaded, failed] = useFonts({ ...FONT_FILES, ...ICON_FONTS });
  const mode = useMode();
  const clock = mode === 'dark' ? 'light' : 'dark';
  // Until the rider's choice of light or dark is known, nothing is drawn in the wrong one.
  const settled = useSettingsReady();
  // The app works without its fonts, so a failure does not hold it up.
  if ((!loaded && !failed) || !settled) return <View style={{ flex: 1, backgroundColor: p.bg }} />;
  return (
    <>
      {/* For pop-ups. Each screen has its own, below: left to itself it goes by the phone, not by the look chosen here. */}
      <StatusBar style={clock} />
      <AlertTaps />
      {/* Each screen draws its own top. */}
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: p.bg }, statusBarStyle: clock }}>
        <Stack.Screen name="index" options={{ title: home }} />
        <Stack.Screen name="stop/[code]" options={{ title: 'Bus stop' }} />
        <Stack.Screen name="ride/[stop]/[service]" options={{ title: 'Just ride' }} />
        <Stack.Screen name="stop-map/[code]" options={{ title: 'Where the stop is', animation: 'slide_from_bottom' }} />
        <Stack.Screen name="add-place" options={{ title: 'Add a place' }} />
        <Stack.Screen name="find-stop" options={{ title: 'Find a bus stop', animation: 'slide_from_bottom' }} />
        <Stack.Screen name="gates" options={{ title: 'Saved shortcuts' }} />
        <Stack.Screen name="add-gate" options={{ title: 'Add a shortcut', animation: 'slide_from_bottom' }} />
        <Stack.Screen name="settings" options={{ title: 'Settings' }} />
        <Stack.Screen name="sounds" options={{ title: 'Sounds' }} />
        {children}
      </Stack>
    </>
  );
}
