import { useEffect, useState } from 'react';
import { ActivityIndicator, BackHandler, Platform, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BusesPanel } from './BusesPanel';
import { MyStopsPanel } from './MyStopsPanel';
import { QuestHome } from './quest/QuestHome';
import { StatsPanel } from './StatsPanel';
import { TabBar, type Tab } from './TabBar';
import { Planner } from './trip/Planner';
import { RideView } from './trip/RideView';
import { TripResult } from './trip/TripResult';
import { usePalette } from '../hooks/usePalette';
import { useQuest } from '../hooks/useQuest';
import type { Earned } from '../lib/questHome';

/** How long to wait for the saved trip before showing the quest anyway. */
const LOAD_WAIT_MS = 2000;

export function HomeScreen() {
  const p = usePalette();
  const { ready, trip, collection, start, startSample, lastResult, dismissResult } = useQuest();
  const [waited, setWaited] = useState(false);
  const [tab, setTab] = useState<Tab>('quest');
  const [planning, setPlanning] = useState(false);
  // What the last trip earned, shown over the map for a moment once back on it.
  const [earned, setEarned] = useState<Earned | null>(null);
  const [badge, setBadge] = useState<string>();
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

  const choose = (next: Tab) => {
    setTab(next);
    setEarned(null);
    setBadge(undefined);
  };

  if (!ready && !waited) {
    return (
      <View style={[styles.center, { backgroundColor: p.bg }]}>
        <ActivityIndicator color={p.ink} />
      </View>
    );
  }

  // A trip, from planning to its result, has the screen to itself.
  if (lastResult) {
    return (
      <TripResult
        result={lastResult}
        onDone={() => {
          setEarned({ badges: lastResult.newBadges, level: lastResult.level?.to });
          setTab('quest');
          dismissResult();
        }}
        onPlan={() => {
          setPlanning(true);
          dismissResult();
        }}
      />
    );
  }
  if (trip) return <RideView />;
  if (planning) return <Planner collection={collection} onStart={start} onClose={() => setPlanning(false)} />;

  return (
    <View style={[styles.fill, { backgroundColor: p.bg }]}>
      <View style={styles.fill}>
        {tab === 'quest' ? (
          <QuestHome
            collection={collection}
            onPlan={() => setPlanning(true)}
            onProfile={() => choose('me')}
            earned={earned}
            onEarned={() => {
              choose('me');
              // A new level is at the top of Me, so no badge is opened over it.
              if (earned?.level === undefined) setBadge(earned?.badges[0]);
            }}
            onEarnedGone={() => setEarned(null)}
          />
        ) : null}
        {tab === 'buses' ? (
          <View style={[styles.fill, { paddingTop: insets.top + 12 }]}>
            <BusesPanel onSample={() => void startSample(Date.now())} />
          </View>
        ) : null}
        {tab === 'saved' ? (
          <View style={[styles.fill, { paddingTop: insets.top + 12 }]}>
            <MyStopsPanel />
          </View>
        ) : null}
        {tab === 'me' ? (
          <View style={[styles.fill, { paddingTop: insets.top + 12 }]}>
            <StatsPanel badge={badge} />
          </View>
        ) : null}
      </View>
      <TabBar tab={tab} onChange={choose} />
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
