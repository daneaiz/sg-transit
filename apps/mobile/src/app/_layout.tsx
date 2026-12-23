import { router, Stack } from 'expo-router';
import { Pressable, StyleSheet, Text, View, useColorScheme } from 'react-native';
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
      <Stack.Screen
        name="index"
        options={{
          title: 'Trips',
          headerRight: () => (
            <View style={styles.headerButtons}>
              <HeaderButton label="Bus times" color={p.ink} onPress={() => router.push('/bus-times')} />
              <HeaderButton label="Collection" color={p.ink} onPress={() => router.push('/collection')} />
            </View>
          ),
        }}
      />
      <Stack.Screen name="bus-times" options={{ title: 'Bus times', headerBackTitle: 'Trips' }} />
      <Stack.Screen name="stop/[code]" options={{ title: 'Stop' }} />
      <Stack.Screen name="collection" options={{ title: 'Collection', headerBackTitle: 'Trips' }} />
    </Stack>
  );
}

function HeaderButton({ label, color, onPress }: { label: string; color: string; onPress(): void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" hitSlop={8} style={styles.headerButton}>
      <Text style={[styles.headerText, { color }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  headerButtons: { flexDirection: 'row', alignItems: 'center' },
  headerButton: { paddingHorizontal: 8 },
  headerText: { fontSize: 16, fontWeight: '600' },
});
