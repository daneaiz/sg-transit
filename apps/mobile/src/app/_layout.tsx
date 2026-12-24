import { Stack, usePathname } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useColorScheme } from 'react-native';
import { theme } from '@transport/shared';

export default function RootLayout() {
  const p = useColorScheme() === 'dark' ? theme.dark : theme.light;
  const path = usePathname();
  return (
    <>
      {/* White clock and battery over the green tops of Home and Stats. */}
      <StatusBar style={path === '/' || path === '/stats' ? 'light' : 'auto'} />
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
            headerTintColor: '#fff',
            headerTitleStyle: { color: '#fff' },
            headerShadowVisible: false,
          }}
        />
      </Stack>
    </>
  );
}
