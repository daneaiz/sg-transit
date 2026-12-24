import { useMemo, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { distanceKm, inSingapore, stops, type Point } from '@transport/shared';
import { useDeviceLocation } from '../hooks/useDeviceLocation';
import { useFavourites } from '../hooks/useFavourites';
import { usePalette } from '../hooks/usePalette';
import { usePullRefresh } from '../hooks/usePullRefresh';
import { savedEntries } from '../lib/saved';
import { StopCard } from './StopCard';
import { Note } from './ui/Note';
import { Text } from './ui/Text';

/** The stops the rider has saved, with their next buses. */
export function MyStopsPanel() {
  const p = usePalette();
  const { device, locate } = useDeviceLocation();
  const [token, setToken] = useState(0);
  const { refreshing, onRefresh } = usePullRefresh(async () => {
    setToken((t) => t + 1);
    await locate();
  });
  return (
    <View style={[styles.fill, { backgroundColor: p.bg }]}>
      <Text accessibilityRole="header" style={[styles.title, { color: p.ink }]}>My Stops</Text>
      <ScrollView style={styles.fill} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}>
        <SavedStops from={device} refreshToken={token} />
      </ScrollView>
    </View>
  );
}

/** The saved stops as a list. `from` is where the phone is, for how far away each one is. */
export function SavedStops({ from, refreshToken }: { from: Point | null | undefined; refreshToken: number }) {
  const { codes } = useFavourites();
  const saved = useMemo(() => savedEntries(codes, stops), [codes]);
  const here = from && inSingapore(from) ? from : null;
  if (saved.length === 0) {
    return <Note title="No stops saved yet" text="Open a stop and tap the bookmark, or pin a bus, to keep it here." />;
  }
  return saved.map((e) => (
    <StopCard
      key={e.code}
      code={e.code}
      stop={e.stop}
      km={here && e.stop ? distanceKm(here, e.stop) : undefined}
      refreshToken={refreshToken}
    />
  ));
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  title: { paddingHorizontal: 20, paddingBottom: 8, fontSize: 32, lineHeight: 38, fontWeight: '700' },
});
