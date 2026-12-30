import { useNavigation } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, BackHandler, Platform, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { PlaceResult } from '@transport/shared';
import { usePalette } from '../../hooks/usePalette';
import { useQuest } from '../../hooks/useQuest';
import { ShownContext } from '../../hooks/useShown';
import { changeSettings, useMode, useSettings } from '../../hooks/useSettings';
import { homeMove, type HomeStage } from '../../lib/motion';
import { onPlanTrip } from '../../lib/planTo';
import type { Tab } from '../../lib/tabTips';
import { openOnTrips, SavedPanel, type Going } from '../SavedPanel';
import { TabBar } from '../TabBar';
import { Planner } from '../trip/Planner';
import { RideView } from '../trip/RideView';
import { Reveal } from '../ui/Appear';
import { Stage } from '../ui/Stage';
import { Explore } from './Explore';
import { LightResult } from './LightResult';
import { LightWelcome } from './LightWelcome';

/** How long to wait for a trip left running before showing the map anyway. */
const LOAD_WAIT_MS = 2000;

/** What the light app opens on: its two tabs, or whichever part of a trip is under way over it. */
export function LightHome() {
  const p = usePalette();
  const mode = useMode();
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const { ready, trip, collection, start, lastResult, dismissResult } = useQuest();
  const { welcomed } = useSettings();
  const [waited, setWaited] = useState(false);
  const [planning, setPlanning] = useState(false);
  const [tab, setTab] = useState<Tab>('explore');
  // A trip was just saved, which led to that tab.
  const [added, setAdded] = useState(false);
  // A saved trip or place the planner opens on.
  const [going, setGoing] = useState<Going>();
  // Goes up with each planner opened, so that one still open, under other screens, starts afresh.
  const [plans, setPlans] = useState(0);
  const [ends, setEnds] = useState<{ from: PlaceResult | null; to: PlaceResult } | null>(null);

  useEffect(() => {
    if (ready) return;
    const id = setTimeout(() => setWaited(true), LOAD_WAIT_MS);
    return () => clearTimeout(id);
  }, [ready]);

  // The result stays drawn while it leaves.
  const [result, setResult] = useState(lastResult);
  if (lastResult && lastResult !== result) setResult(lastResult);

  // Once a trip starts the planner is done with, so its end leads back to the map.
  const riding = trip !== null;
  useEffect(() => {
    if (!riding) return;
    setPlanning(false);
    setAdded(false);
    setTab('explore');
  }, [riding]);

  const plan = (to?: Going) => {
    setGoing(to);
    setPlans((n) => n + 1);
    setPlanning(true);
  };
  useEffect(() => onPlanTrip((to) => plan(to)), []);

  // Android's back button leaves the planner rather than the app.
  useEffect(() => {
    if (!planning || Platform.OS !== 'android') return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      setPlanning(false);
      return true;
    });
    return () => sub.remove();
  }, [planning]);

  const stage: HomeStage = !ready && !waited ? 'loading' : lastResult ? 'result' : trip ? 'ride' : !welcomed ? 'welcome' : planning ? 'planner' : 'home';

  useEffect(() => navigation.setOptions({ statusBarStyle: mode === 'dark' ? 'light' : 'dark' }), [navigation, mode]);

  const showSaved = () => {
    openOnTrips();
    setPlanning(false);
    setAdded(true);
    setTab('saved');
  };
  const choose = (next: Tab) => {
    setAdded(false);
    setTab(next);
  };

  const screen = (shown: HomeStage) => {
    switch (shown) {
      case 'result':
        return result ? (
          <LightResult
            result={result}
            ends={ends}
            onDone={dismissResult}
            onPlan={() => {
              dismissResult();
              plan();
            }}
          />
        ) : null;
      case 'welcome':
        return <LightWelcome onDone={() => changeSettings({ welcomed: true })} />;
      case 'ride':
        return <RideView />;
      case 'planner':
        return (
          <Planner
            key={plans}
            going={going}
            ahead={false}
            collection={collection}
            onStart={async (chosen, to, now, from) => {
              setEnds(from);
              await start(chosen, to, now);
            }}
            onClose={() => setPlanning(false)}
            onSaved={showSaved}
          />
        );
      case 'home':
        return (
          <View style={[styles.fill, { backgroundColor: p.bg }]}>
            <View style={styles.fill}>
              {/* Stays under Saved, so that the map is as it was left. */}
              <View
                style={styles.fill}
                accessibilityElementsHidden={tab !== 'explore'}
                importantForAccessibility={tab === 'explore' ? 'auto' : 'no-hide-descendants'}
              >
                <ShownContext.Provider value={tab === 'explore'}><Explore onPlan={() => plan()} /></ShownContext.Provider>
              </View>
              <Reveal from={0} style={[StyleSheet.absoluteFill, { paddingTop: insets.top + 12, backgroundColor: p.bg }]}>
                {tab === 'saved' ? <SavedPanel added={added} onPlan={plan} /> : null}
              </Reveal>
            </View>
            <TabBar tab={tab} unopened={NONE} onChange={choose} />
          </View>
        );
      default:
        return <View style={[styles.center, { backgroundColor: p.bg }]}><ActivityIndicator color={p.ink} /></View>;
    }
  };

  return <Stage id={stage} move={homeMove} render={screen} />;
}

const NONE: Tab[] = [];

const styles = StyleSheet.create({
  fill: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
