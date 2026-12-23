import { router, Tabs } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View, useColorScheme } from 'react-native';
import { theme } from '@transport/shared';
import { Planner } from '../../components/trip/Planner';
import { RideView } from '../../components/trip/RideView';
import { TripResult } from '../../components/trip/TripResult';
import { useQuest } from '../../hooks/useQuest';

/** How long to wait for the saved trip before showing the planner anyway. */
const LOAD_WAIT_MS = 2000;

export default function Trips() {
  const p = useColorScheme() === 'dark' ? theme.dark : theme.light;
  const { ready, trip, collection, start, startSample, lastResult, dismissResult } = useQuest();
  const [waited, setWaited] = useState(false);

  // Don't flash the planner while a saved trip may still be loading, but never wait forever.
  useEffect(() => {
    if (ready) return;
    const id = setTimeout(() => setWaited(true), LOAD_WAIT_MS);
    return () => clearTimeout(id);
  }, [ready]);

  const content = () => {
    if (!ready && !waited) {
      return (
        <View style={[styles.center, { backgroundColor: p.bg }]}>
          <ActivityIndicator color={p.mute} />
        </View>
      );
    }
    if (lastResult) return <TripResult result={lastResult} onDone={dismissResult} />;
    if (!trip) return <Planner collection={collection} onStart={start} onSample={startSample} />;
    return <RideView />;
  };

  return (
    <>
      <Tabs.Screen
        options={{
          headerRight: () => (
            <Pressable
              onPress={() => router.push('/collection')}
              accessibilityRole="button"
              hitSlop={8}
              style={styles.headerButton}
            >
              <Text style={{ color: p.ink, fontSize: 16, fontWeight: '600' }}>Collection</Text>
            </Pressable>
          ),
        }}
      />
      {content()}
    </>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  headerButton: { paddingHorizontal: 16 },
});
