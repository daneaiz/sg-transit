import { router } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View, useColorScheme } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { theme } from '@transport/shared';
import { Planner } from './trip/Planner';
import { RideView } from './trip/RideView';
import { TripResult } from './trip/TripResult';
import { useQuest } from '../hooks/useQuest';

/** How long to wait for the saved trip before showing the planner anyway. */
const LOAD_WAIT_MS = 2000;

export function HomeScreen() {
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

  return (
    <View style={[styles.fill, { backgroundColor: p.bg }]}>
      <View style={[styles.header, { paddingTop: insets.top, backgroundColor: p.top }]}>
        <Text accessibilityRole="header" style={[styles.title, { color: p.onTop }]}>Home</Text>
        {/* The ride fills the screen, so bus times need a way in. */}
        {trip ? <HeaderButton label="Bus times" onPress={() => router.push('/bus-times')} /> : null}
        <HeaderButton label="Stats" icon={<BarsIcon />} onPress={() => router.push('/stats')} />
      </View>
      {/* Keep the bottom buttons clear of the home indicator. */}
      <View style={[styles.fill, { paddingBottom: insets.bottom }]}>{content()}</View>
    </View>
  );
}

function HeaderButton({ label, icon, onPress }: { label: string; icon?: ReactNode; onPress(): void }) {
  const p = useColorScheme() === 'dark' ? theme.dark : theme.light;
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={styles.headerButton}>
      {icon}
      <Text style={[styles.headerButtonText, { color: p.onTop }]}>{label}</Text>
    </Pressable>
  );
}

function BarsIcon() {
  const p = useColorScheme() === 'dark' ? theme.dark : theme.light;
  return (
    <View style={styles.bars}>
      {[6, 14, 10].map((height) => (
        <View key={height} style={[styles.bar, { height, backgroundColor: p.topIcon }]} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16 },
  title: { flex: 1, paddingVertical: 8, fontSize: 30, fontWeight: '800' },
  headerButton: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44, paddingLeft: 16 },
  bars: { flexDirection: 'row', alignItems: 'flex-end', gap: 3 },
  bar: { width: 3, borderRadius: 1.5 },
  headerButtonText: { fontSize: 17, fontWeight: '600' },
});
