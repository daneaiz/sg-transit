import { Stack, usePathname } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useColorScheme } from 'react-native';
import { theme } from '@transport/shared';

export default function RootLayout() {
  const p = useColorScheme() === 'dark' ? theme.dark : theme.light;
  const path = usePathname();
  return (
    <>
      {/* The clock and battery must read on the top of each screen: yellow on Stats, dark on the others. */}
      <StatusBar style={path === '/stats' ? 'dark' : 'light'} />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: p.top },
          headerTintColor: p.onTop,
          headerTitleStyle: { color: p.onTop },
          headerShadowVisible: false,
          contentStyle: { backgroundColor: p.bg },
        }}
      >
        <Stack.Screen name="index" options={{ title: 'Quest', headerShown: false }} />
        <Stack.Screen name="bus-times" options={{ title: 'Bus times' }} />
        <Stack.Screen name="stop/[code]" options={{ title: 'Bus stop' }} />
        <Stack.Screen name="ride/[stop]/[service]" options={{ title: 'Just ride' }} />
        <Stack.Screen
          name="stats"
          options={{
            title: 'Stats',
            headerStyle: { backgroundColor: theme.accent },
            headerTintColor: theme.onAccent,
            headerTitleStyle: { color: theme.onAccent },
          }}
        />
      </Stack>
    </>
  );
}
