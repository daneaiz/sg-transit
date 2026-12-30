import { router, useNavigation } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, BackHandler, Platform, StyleSheet, View } from 'react-native';
import type { PlaceResult } from '@transport/shared';
import { usePalette } from '../../hooks/usePalette';
import { useQuest } from '../../hooks/useQuest';
import { changeSettings, useMode, useSettings } from '../../hooks/useSettings';
import { homeMove, type HomeStage } from '../../lib/motion';
import { onPlanTrip } from '../../lib/planTo';
import { openOnTrips, type Going } from '../SavedPanel';
import { Planner } from '../trip/Planner';
import { RideView } from '../trip/RideView';
import { Stage } from '../ui/Stage';
import { Explore } from './Explore';
import { LightResult } from './LightResult';
import { LightWelcome } from './LightWelcome';

/** How long to wait for a trip left running before showing the map anyway. */
const LOAD_WAIT_MS = 2000;

/** What the light app opens on: its map, or whichever part of a trip is under way over it. */
export function LightHome() {
  const p = usePalette();
  const mode = useMode();
  const navigation = useNavigation();
  const { ready, trip, collection, start, lastResult, dismissResult } = useQuest();
  const { welcomed } = useSettings();
  const [waited, setWaited] = useState(false);
  const [planning, setPlanning] = useState(false);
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
    if (riding) setPlanning(false);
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
    router.push('/saved?added=1' as '/settings');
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
        return <Explore onPlan={() => plan()} />;
      default:
        return <View style={[styles.center, { backgroundColor: p.bg }]}><ActivityIndicator color={p.ink} /></View>;
    }
  };

  return <Stage id={stage} move={homeMove} render={screen} />;
}

const styles = StyleSheet.create({ center: { flex: 1, alignItems: 'center', justifyContent: 'center' } });
