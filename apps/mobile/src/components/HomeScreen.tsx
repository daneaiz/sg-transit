import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, BackHandler, Platform, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BadgesPanel } from './BadgesPanel';
import { ExplorePanel } from './ExplorePanel';
import { MyStopsPanel } from './MyStopsPanel';
import { QuestHome } from './quest/QuestHome';
import { StatsPanel } from './StatsPanel';
import { TabBar, type Tab } from './TabBar';
import { Planner } from './trip/Planner';
import { RideView } from './trip/RideView';
import { TripResult } from './trip/TripResult';
import { Stage } from './ui/Stage';
import { usePalette } from '../hooks/usePalette';
import { useQuest } from '../hooks/useQuest';
import { earnedBadges } from '../lib/badges';
import { homeMove, type HomeStage } from '../lib/motion';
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
  // The result stays drawn while it leaves.
  const [result, setResult] = useState(lastResult);
  if (lastResult && lastResult !== result) setResult(lastResult);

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

  // A trip, from planning to its result, has the screen to itself.
  const stage: HomeStage = !ready && !waited ? 'loading' : lastResult ? 'result' : trip ? 'ride' : planning ? 'planner' : 'home';

  const panel = (shown: Tab) => {
    if (shown === 'quest') {
      return (
        <QuestHome
          collection={collection}
          onPlan={() => setPlanning(true)}
          onProfile={() => choose('me')}
          earned={earned}
          onEarned={() => {
            // A new level is at the top of Me; a badge opens among the others.
            if (earned?.level !== undefined) return choose('me');
            choose('badges');
            setBadge(earnedBadges(earned?.badges ?? [])[0]?.badge.id);
          }}
          onEarnedGone={() => setEarned(null)}
        />
      );
    }
    return (
      <View style={[styles.fill, { paddingTop: insets.top + 12, backgroundColor: p.bg }]}>
        {shown === 'explore' ? <ExplorePanel onSample={() => void startSample(Date.now())} /> : null}
        {shown === 'saved' ? <MyStopsPanel /> : null}
        {shown === 'badges' ? <BadgesPanel first={badge} /> : null}
        {shown === 'me' ? <StatsPanel onSettings={() => router.push('/settings')} /> : null}
      </View>
    );
  };

  const screen = (shown: HomeStage) => {
    switch (shown) {
      case 'loading':
        return (
          <View style={[styles.center, { backgroundColor: p.bg }]}>
            <ActivityIndicator color={p.ink} />
          </View>
        );
      case 'result':
        return result ? (
          <TripResult
            result={result}
            onDone={() => {
              setEarned({ badges: result.newBadges, level: result.level?.to });
              setTab('quest');
              dismissResult();
            }}
            onPlan={() => {
              setPlanning(true);
              dismissResult();
            }}
          />
        ) : null;
      case 'ride':
        return <RideView />;
      case 'planner':
        return <Planner collection={collection} onStart={start} onClose={() => setPlanning(false)} />;
      case 'home':
        return (
          <View style={[styles.fill, { backgroundColor: p.bg }]}>
            <Stage id={tab} move={() => 'fade'} render={panel} />
            <TabBar tab={tab} onChange={choose} />
          </View>
        );
    }
  };

  return <Stage id={stage} move={homeMove} render={screen} />;
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
