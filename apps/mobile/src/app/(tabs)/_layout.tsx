import { Tabs } from 'expo-router';
import { useColorScheme } from 'react-native';
import { theme } from '@transport/shared';

export default function TabsLayout() {
  const p = useColorScheme() === 'dark' ? theme.dark : theme.light;
  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: p.bg },
        headerTintColor: p.ink,
        headerTitleStyle: { color: p.ink },
        sceneStyle: { backgroundColor: p.bg },
        tabBarStyle: { backgroundColor: p.panel, borderTopColor: p.line },
        tabBarActiveTintColor: p.ink,
        tabBarInactiveTintColor: p.mute,
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Nearby' }} />
      <Tabs.Screen name="map" options={{ title: 'Map' }} />
      <Tabs.Screen name="saved" options={{ title: 'My stops' }} />
      <Tabs.Screen name="trips" options={{ title: 'Trips' }} />
    </Tabs>
  );
}
