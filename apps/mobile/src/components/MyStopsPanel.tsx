import { useMemo, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { distanceKm, inSingapore, stops } from '@transport/shared';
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
  const { codes } = useFavourites();
  const saved = useMemo(() => savedEntries(codes, stops), [codes]);
  const [token, setToken] = useState(0);
  const { refreshing, onRefresh } = usePullRefresh(async () => {
    setToken((t) => t + 1);
    await locate();
  });
  const from = device && inSingapore(device) ? device : null;
  return (
    <View style={[styles.fill, { backgroundColor: p.bg }]}>
      <Text accessibilityRole="header" style={[styles.title, { color: p.ink }]}>My Stops</Text>
      <ScrollView style={styles.fill} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}>
        {saved.length === 0 ? (
          <View style={styles.empty}>
            <Note boxed title="No stops saved yet" text="So much space, so few stops. Open a stop and tap the bookmark, or pin a bus, to keep it here." />
          </View>
        ) : saved.map((e) => (
          <StopCard
            key={e.code}
            code={e.code}
            stop={e.stop}
            km={from && e.stop ? distanceKm(from, e.stop) : undefined}
            refreshToken={token}
          />
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  empty: { marginTop: 12 },
  title: { paddingHorizontal: 20, paddingBottom: 8, fontSize: 32, lineHeight: 38, fontWeight: '700' },
});
