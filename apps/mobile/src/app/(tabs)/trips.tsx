import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View, useColorScheme } from 'react-native';
import { theme } from '@transport/shared';
import { Planner } from '../../components/trip/Planner';
import { RideView } from '../../components/trip/RideView';
import { useQuest } from '../../hooks/useQuest';

/** How long to wait for the saved trip before showing the planner anyway. */
const LOAD_WAIT_MS = 2000;

export default function Trips() {
  const p = useColorScheme() === 'dark' ? theme.dark : theme.light;
  const { ready, trip, collection, start } = useQuest();
  const [waited, setWaited] = useState(false);

  // Don't flash the planner while a saved trip may still be loading, but never wait forever.
  useEffect(() => {
    if (ready) return;
    const id = setTimeout(() => setWaited(true), LOAD_WAIT_MS);
    return () => clearTimeout(id);
  }, [ready]);

  if (!ready && !waited) {
    return (
      <View style={[styles.center, { backgroundColor: p.bg }]}>
        <ActivityIndicator color={p.mute} />
      </View>
    );
  }
  if (!trip) return <Planner collection={collection} onStart={start} />;
  return <RideView />;
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
