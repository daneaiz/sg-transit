import { router } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { ActivityIndicator, BackHandler, Platform, Pressable, StyleSheet, Text, View, useColorScheme } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { theme } from '@transport/shared';
import { BusesPanel } from './BusesPanel';
import { QuestHome } from './quest/QuestHome';
import { StatsPanel } from './StatsPanel';
import { TabBar, type Tab } from './TabBar';
import { Planner } from './trip/Planner';
import { RideView } from './trip/RideView';
import { TripResult } from './trip/TripResult';
import { useQuest } from '../hooks/useQuest';

/** How long to wait for the saved trip before showing the quest anyway. */
const LOAD_WAIT_MS = 2000;

export function HomeScreen() {
  const p = useColorScheme() === 'dark' ? theme.dark : theme.light;
  const { ready, trip, collection, start, startSample, lastResult, dismissResult } = useQuest();
  const [waited, setWaited] = useState(false);
  const [tab, setTab] = useState<Tab>('quest');
  const [planning, setPlanning] = useState(false);
  const insets = useSafeAreaInsets();

  // Don't flash the quest while a saved trip may still be loading, but never wait forever.
  useEffect(() => {
    if (ready) return;
    const id = setTimeout(() => setWaited(true), LOAD_WAIT_MS);
    return () => clearTimeout(id);
  }, [ready]);

  // Once a trip starts the planner is done with, so its end leads back to the map.
  const riding = trip !== null;
  useEffect(() => {
    if (riding) setPlanning(false);
  }, [riding]);

  // Android's back button leaves the planner rather than the app.
  useEffect(() => {
    if (!planning || Platform.OS !== 'android') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      setPlanning(false);
      return true;
    });
    return () => sub.remove();
  }, [planning]);

  if (!ready && !waited) {
    return (
      <View style={[styles.center, { backgroundColor: theme.light.top }]}>
        <ActivityIndicator color="#fff" />
      </View>
    );
  }

  // A trip, from planning to its result, has the screen to itself.
  if (lastResult || trip || planning) {
    return (
      <View style={[styles.fill, { backgroundColor: p.bg }]}>
        <Header title={trip || lastResult ? 'Quest' : 'New quest'}>
          {trip ? (
            <>
              <HeaderButton label="Bus times" onPress={() => router.push('/bus-times')} />
              <HeaderButton label="Stats" onPress={() => router.push('/stats')} />
            </>
          ) : lastResult ? null : (
            <HeaderButton label="Cancel" onPress={() => setPlanning(false)} />
          )}
        </Header>
        {/* Keep the bottom buttons clear of the home indicator. */}
        <View style={[styles.fill, { paddingBottom: insets.bottom }]}>
          {lastResult ? (
            <TripResult result={lastResult} onDone={dismissResult} />
          ) : trip ? (
            <RideView />
          ) : (
            <Planner collection={collection} onStart={start} onSample={startSample} />
          )}
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.fill, { backgroundColor: p.bg }]}>
      <View style={styles.fill}>
        {tab === 'quest' ? (
          <QuestHome
            collection={collection}
            onPlan={() => setPlanning(true)}
            onSample={() => void startSample(Date.now())}
          />
        ) : null}
        {tab === 'buses' ? (
          <>
            <Header title="Buses" />
            <BusesPanel />
          </>
        ) : null}
        {tab === 'me' ? (
          <>
            <Header title="Me" />
            <StatsPanel />
          </>
        ) : null}
      </View>
      <TabBar tab={tab} onChange={setTab} />
    </View>
  );
}

function Header({ title, children }: { title: string; children?: ReactNode }) {
  const p = useColorScheme() === 'dark' ? theme.dark : theme.light;
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.header, { paddingTop: insets.top, backgroundColor: p.top }]}>
      <Text accessibilityRole="header" style={[styles.title, { color: p.onTop }]}>{title}</Text>
      {children}
    </View>
  );
}

function HeaderButton({ label, onPress }: { label: string; onPress(): void }) {
  const p = useColorScheme() === 'dark' ? theme.dark : theme.light;
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={styles.headerButton}>
      <Text style={[styles.headerButtonText, { color: p.onTop }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16 },
  title: { flex: 1, paddingVertical: 8, fontSize: 30, fontWeight: '800' },
  headerButton: { justifyContent: 'center', minHeight: 44, paddingLeft: 16 },
  headerButtonText: { fontSize: 17, fontWeight: '600' },
});
