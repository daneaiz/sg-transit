import { Stack, usePathname } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useColorScheme } from 'react-native';
import { theme } from '@transport/shared';

export default function RootLayout() {
  const dark = useColorScheme() === 'dark';
  const p = dark ? theme.dark : theme.light;
  const path = usePathname();
  return (
    <>
      {/* The clock and battery must read on the top of each screen: Home and Stop are dark in light mode, yellow in dark mode. */}
      <StatusBar style={path === '/' || path.startsWith('/stop/') ? (dark ? 'dark' : 'light') : path === '/stats' ? 'dark' : 'auto'} />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: p.bg },
          headerTintColor: p.ink,
          headerTitleStyle: { color: p.ink },
          contentStyle: { backgroundColor: p.bg },
        }}
      >
        <Stack.Screen name="index" options={{ title: 'Home', headerShown: false }} />
        <Stack.Screen name="bus-times" options={{ title: 'Bus times' }} />
        <Stack.Screen
          name="stop/[code]"
          options={{
            title: 'Bus stop',
            headerStyle: { backgroundColor: p.top },
            headerTintColor: p.onTop,
            headerTitleStyle: { color: p.onTop },
            headerShadowVisible: false,
          }}
        />
        <Stack.Screen
          name="stats"
          options={{
            title: 'Stats',
            headerStyle: { backgroundColor: theme.accent },
            headerTintColor: theme.onAccent,
            headerTitleStyle: { color: theme.onAccent },
            headerShadowVisible: false,
          }}
        />
      </Stack>
    </>
  );
}
