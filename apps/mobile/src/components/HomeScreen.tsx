import { router, useNavigation } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, BackHandler, Platform, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BadgesPanel } from './BadgesPanel';
import { ExplorePanel } from './ExplorePanel';
import { QuestHome } from './quest/QuestHome';
import { StickerPack } from './quest/StickerPack';
import { openOnTrips, SavedPanel, type Going } from './SavedPanel';
import { StatsPanel } from './StatsPanel';
import { TabBar, type Tab } from './TabBar';
import { Planner } from './trip/Planner';
import { RideView } from './trip/RideView';
import { TripResult } from './trip/TripResult';
import { Stage } from './ui/Stage';
import { usePalette } from '../hooks/usePalette';
import type { TripResultData } from '../hooks/questStore';
import { useQuest } from '../hooks/useQuest';
import { useMode } from '../hooks/useSettings';
import { earnedBadges, heldSticker, type EarnedSticker } from '../lib/badges';
import { homeMove, type HomeStage } from '../lib/motion';
import { onPlanTo } from '../lib/planTo';
import { onReplayPack } from '../lib/replayPack';
import { swapStopsView } from '../lib/stopsView';

/** How long to wait for the saved trip before showing the quest anyway. */
const LOAD_WAIT_MS = 2000;

export function HomeScreen() {
  const p = usePalette();
  const mode = useMode();
  const navigation = useNavigation();
  const { ready, trip, collection, start, startSample, lastResult, dismissResult } = useQuest();
  const [waited, setWaited] = useState(false);
  const [tab, setTab] = useState<Tab>('quest');
  const [planning, setPlanning] = useState(false);
  // A saved trip or place the planner opens on.
  const [going, setGoing] = useState<Going>();
  // Goes up with each planner opened, so that one still open, under other screens, starts afresh.
  const [plans, setPlans] = useState(0);
  // The planner was opened to save a trip, rather than to leave now.
  const [ahead, setAhead] = useState(false);
  const [tripAdded, setTripAdded] = useState(false);
  // The level the last trip reached, shown over the map for a moment once back on it.
  const [newLevel, setNewLevel] = useState<number | null>(null);
  // The stickers the last trip earned: in a pack to open, then landing among the others.
  const [stickers, setStickers] = useState<EarnedSticker[]>([]);
  const [packed, setPacked] = useState(false);
  const [replay, setReplay] = useState(false);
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

  const plan = (to?: Going, later = false) => {
    setGoing(to);
    setPlans((n) => n + 1);
    setAhead(later);
    setTripAdded(false);
    setPlanning(true);
  };

  // A place picked on another screen.
  useEffect(() => onPlanTo((to) => plan({ from: null, to })), []);

  const showSaved = () => {
    openOnTrips();
    setTripAdded(true);
    setTab('saved');
    setPlanning(false);
  };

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
    // Tapped again, Explore goes between its list and its map.
    if (next === 'explore' && tab === 'explore') swapStopsView();
    // A new level waits for the map, which comes after the stickers.
    if (tab === 'quest') setNewLevel(null);
    setTab(next);
    setTripAdded(false);
    setStickers([]);
  };

  // Settings can open a pack again, with a sticker the rider has.
  useEffect(() => onReplayPack(() => {
    const sticker = heldSticker(collection.badges);
    if (!sticker) return;
    setReplay(true);
    setStickers([sticker]);
    setPacked(true);
    setTab('badges');
  }), [collection]);

  const closeResult = (closed: TripResultData) => {
    const got = earnedBadges(closed.newBadges);
    setNewLevel(closed.level?.to ?? null);
    setStickers(got);
    setReplay(false);
    setPacked(got.length > 0);
    // Under the pack already, for when it is done with.
    setTab(got.length > 0 ? 'badges' : 'quest');
    dismissResult();
    return got.length > 0;
  };

  // A trip, from planning to its result, has the screen to itself.
  const stage: HomeStage = !ready && !waited ? 'loading' : lastResult ? 'result' : packed ? 'pack' : trip ? 'ride' : planning ? 'planner' : 'home';

  // The pack is dark whichever look is chosen. The screen's own setting is the one an iPhone goes by.
  const clock = mode === 'dark' || stage === 'pack' ? 'light' : 'dark';
  useEffect(() => navigation.setOptions({ statusBarStyle: clock }), [navigation, clock]);

  const panel = (shown: Tab) => {
    if (shown === 'quest') {
      return (
        <QuestHome
          collection={collection}
          onPlan={() => plan()}
          onProfile={() => choose('me')}
          newLevel={newLevel}
          // Its place is at the top of Me.
          onNewLevel={() => choose('me')}
          onNewLevelGone={() => setNewLevel(null)}
        />
      );
    }
    return (
      <View style={[styles.fill, { paddingTop: insets.top + 12, backgroundColor: p.bg }]}>
        {shown === 'explore' ? <ExplorePanel onSample={() => void startSample(Date.now())} /> : null}
        {shown === 'saved' ? <SavedPanel added={tripAdded} onPlan={(to) => plan(to, !to)} /> : null}
        {shown === 'badges' ? <BadgesPanel landing={stickers} /> : null}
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
            onDone={() => closeResult(result)}
            onPlan={() => {
              // A pack comes first, and leads to the stickers.
              if (!closeResult(result)) plan();
            }}
          />
        ) : null;
      case 'pack':
        return <StickerPack stickers={stickers} replay={replay} onDone={() => setPacked(false)} />;
      case 'ride':
        return <RideView />;
      case 'planner':
        return <Planner key={plans} going={going} ahead={ahead} collection={collection} onStart={start} onClose={() => setPlanning(false)} onSaved={showSaved} />;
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
