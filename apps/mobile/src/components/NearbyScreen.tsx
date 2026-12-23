import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, RefreshControl, Pressable, StyleSheet, Text, View, useColorScheme } from 'react-native';
import { nearestStops, stops, theme } from '@transport/shared';
import type { PlaceResult, Point } from '@transport/shared';
import { AlertBanner } from './AlertBanner';
import { SearchBar } from './SearchBar';
import { StopCard } from './StopCard';
import { getDeviceLocation } from '../lib/deviceLocation';
import { useAppActive } from '../hooks/useAppActive';
import { resolveOrigin } from '../lib/origin';

// Outside the component, which remounts on every visit: only the first lookup of the session may prompt.
let askedOnce = false;

export function NearbyScreen() {
  const p = useColorScheme() === 'dark' ? theme.dark : theme.light;
  const [place, setPlace] = useState<PlaceResult | null>(null);
  const [device, setDevice] = useState<Point | null>(null);
  const [searchKey, setSearchKey] = useState(0);

  const [locating, setLocating] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const lookupSeq = useRef(0);
  const active = useAppActive();

  // Looks up the device position. The first lookup may show the permission prompt; later
  // automatic ones (screen focus, app back in foreground) never prompt again.
  const locate = useCallback(async (forceAsk = false) => {
    const mine = ++lookupSeq.current;
    const ask = forceAsk || !askedOnce;
    askedOnce = true;
    setLocating(true);
    const loc = await getDeviceLocation({ ask });
    if (mine !== lookupSeq.current) return;
    setDevice((prev) => loc ?? prev);
    setLocating(false);
  }, []);

  useFocusEffect(
    useCallback(() => {
      if (active) void locate();
    }, [active, locate]),
  );

  useEffect(() => () => void lookupSeq.current++, []);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await locate(true);
    setRefreshing(false);
  }, [locate]);

  const origin = resolveOrigin(place, device);
  const point = origin.kind === 'none' ? null : origin.point;
  const near = useMemo(() => (point ? nearestStops(stops, point, 10) : []), [point?.lat, point?.lng]); // eslint-disable-line react-hooks/exhaustive-deps

  const header = (
    <View>
      <AlertBanner />
      {/* key remounts the search box after a pick, which clears it and its results */}
      <SearchBar
        key={searchKey}
        onPickStop={(code) => router.push(`/stop/${code}`)}
        onPickPlace={(pl) => {
          setPlace(pl);
          setSearchKey((k) => k + 1);
        }}
      />
      {origin.kind === 'place' && (
        <Pressable
          onPress={() => setPlace(null)}
          accessibilityRole="button"
          accessibilityLabel={`Near ${origin.label}. Clear to use your location`}
          style={[styles.chip, { backgroundColor: p.panel, borderColor: p.line }]}
        >
          <Text style={{ color: p.ink }}>Near {origin.label}  ✕</Text>
        </Pressable>
      )}
      {origin.kind === 'none' && (
        <Text style={[styles.prompt, { color: p.mute }]}>
          {locating ? 'Finding stops near you…' : 'Search for a stop or place to see buses nearby.'}
        </Text>
      )}
    </View>
  );

  return (
    <FlatList
      style={{ backgroundColor: p.bg }}
      data={near}
      keyExtractor={(s) => s.code}
      renderItem={({ item }) => <StopCard stop={item} km={item.km} />}
      ListHeaderComponent={header}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
    />
  );
}

const styles = StyleSheet.create({
  chip: {
    alignSelf: 'flex-start',
    marginHorizontal: 12,
    marginBottom: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: 1,
    borderRadius: 999,
  },
  prompt: { padding: 24, textAlign: 'center' },
});
