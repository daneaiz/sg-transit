import { useEffect, useMemo, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { distanceKm, inSingapore, stops, type PlaceResult, type Point } from '@transport/shared';
import { useDeviceLocation } from '../hooks/useDeviceLocation';
import { useFavourites } from '../hooks/useFavourites';
import { usePalette } from '../hooks/usePalette';
import { usePullRefresh } from '../hooks/usePullRefresh';
import { useToast } from '../hooks/useToast';
import { savedEntries } from '../lib/saved';
import { SavedBuses } from './saved/SavedBuses';
import { SavedPlaces } from './saved/SavedPlaces';
import { SavedTrips } from './saved/SavedTrips';
import { StopCard } from './StopCard';
import { Toast } from './trip/Toast';
import { Note } from './ui/Note';
import { PageTop } from './ui/PageTop';
import { SwipeTabs } from './ui/SwipeTabs';
import { Text } from './ui/Text';

const FOOT = 24;

type Kind = 'stops' | 'buses' | 'trips' | 'places';
const VIEWS = [
  { key: 'stops', label: 'Stops' },
  { key: 'buses', label: 'Buses' },
  { key: 'trips', label: 'Trips' },
  { key: 'places', label: 'Places' },
] as const satisfies { key: Kind; label: string }[];

// Kept for as long as the app runs, so closing a trip opened from here comes back to the same list.
let last: Kind = 'stops';

/** Has the panel open on the trips. */
export const openOnTrips = () => {
  last = 'trips';
};

/** A trip to look up: from null is wherever the phone is. */
export type Going = { from: PlaceResult | null; to: PlaceResult };

/** What the rider has saved: stops, buses, trips to come and places to visit. */
export function SavedPanel({ added, foot = 0, onPlan, onBack }: {
  /** A trip was just saved, which led here. */
  added: boolean;
  /** What lies over the foot of the screen, in points. */
  foot?: number;
  /** Opens the planner, on a trip if given one. */
  onPlan(going?: Going): void;
  /** Leads back, where it is a screen of its own. */
  onBack?(): void;
}) {
  const p = usePalette();
  const { device, locate } = useDeviceLocation();
  const [view, setView] = useState(last);
  const [token, setToken] = useState(0);
  const { toast, say, clear } = useToast();
  useEffect(() => {
    if (added) say('Trip saved');
  }, [added, say]);
  const { refreshing, onRefresh } = usePullRefresh(async () => {
    setToken((t) => t + 1);
    await locate();
  });
  const from = device && inSingapore(device) ? device : null;
  return (
    <View style={[styles.fill, { backgroundColor: p.bg }]}>
      {onBack ? <PageTop title="Saved" back="Explore" onBack={onBack} />
        : <Text accessibilityRole="header" style={[styles.title, { color: p.ink }]}>Saved</Text>}
      <SwipeTabs
        tabs={VIEWS}
        chosen={view}
        onChoose={(next) => {
          last = next;
          setView(next);
        }}
        page={(key, shown) => (
          <ScrollView
            style={styles.fill}
            contentContainerStyle={{ paddingBottom: FOOT + foot }}
            refreshControl={key === 'stops' || key === 'buses' ? <RefreshControl refreshing={refreshing && shown} onRefresh={onRefresh} /> : undefined}
          >
            {key === 'stops' ? <SavedStops from={from} refreshToken={token} />
              : key === 'buses' ? <SavedBuses from={from} refreshToken={token} />
              : key === 'trips' ? <SavedTrips onPlan={onPlan} say={say} />
              : <SavedPlaces onPlan={onPlan} say={say} />}
          </ScrollView>
        )}
      >
        <Toast low inset={foot} toast={toast} onGone={clear} />
      </SwipeTabs>
    </View>
  );
}

function SavedStops({ from, refreshToken }: { from: Point | null; refreshToken: number }) {
  const { codes } = useFavourites();
  const saved = useMemo(() => savedEntries(codes, stops), [codes]);
  if (saved.length === 0) {
    return (
      <View style={styles.empty}>
        <Note boxed title="No stops saved yet" text="So much space, so few stops. Open a stop and tap the bookmark, or pin a bus, to keep it here." />
      </View>
    );
  }
  return saved.map((e) => (
    <StopCard
      key={e.code}
      code={e.code}
      stop={e.stop}
      km={from && e.stop ? distanceKm(from, e.stop) : undefined}
      refreshToken={refreshToken}
    />
  ));
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  empty: { marginTop: 20 },
  title: { paddingHorizontal: 20, paddingBottom: 4, fontSize: 32, lineHeight: 38, fontWeight: '700' },
});
