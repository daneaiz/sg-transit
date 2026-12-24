import { Stack, usePathname } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useColorScheme } from 'react-native';
import { theme } from '@transport/shared';

export default function RootLayout() {
  const p = useColorScheme() === 'dark' ? theme.dark : theme.light;
  const path = usePathname();
  return (
    <>
      {/* Dark clock and battery over the yellow tops of Home and Stats. */}
      <StatusBar style={path === '/' || path === '/stats' ? 'dark' : 'auto'} />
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
        <Stack.Screen name="stop/[code]" options={{ title: 'Stop' }} />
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
