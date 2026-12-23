import { Stack } from 'expo-router';
import { useColorScheme } from 'react-native';
import { theme } from '@transport/shared';

export default function RootLayout() {
  const p = useColorScheme() === 'dark' ? theme.dark : theme.light;
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: p.bg },
        headerTintColor: p.ink,
        headerTitleStyle: { color: p.ink },
        contentStyle: { backgroundColor: p.bg },
      }}
    >
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="stop/[code]" options={{ title: 'Stop' }} />
      <Stack.Screen name="collection" options={{ title: 'Collection', headerBackTitle: 'Trips' }} />
    </Stack>
  );
}
