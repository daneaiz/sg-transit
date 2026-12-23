import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View, useColorScheme } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { theme } from '@transport/shared';
import { Planner } from './trip/Planner';
import { RideView } from './trip/RideView';
import { TripResult } from './trip/TripResult';
import { useQuest } from '../hooks/useQuest';

/** How long to wait for the saved trip before showing the planner anyway. */
const LOAD_WAIT_MS = 2000;

export function TripsScreen() {
  const p = useColorScheme() === 'dark' ? theme.dark : theme.light;
  const { ready, trip, collection, start, startSample, lastResult, dismissResult } = useQuest();
  const [waited, setWaited] = useState(false);
  const insets = useSafeAreaInsets();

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

  // No tab bar below, so keep the bottom buttons clear of the home indicator.
  return <View style={[styles.fill, { backgroundColor: p.bg, paddingBottom: insets.bottom }]}>{content()}</View>;
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
