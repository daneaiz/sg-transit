import * as Location from 'expo-location';
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View, useColorScheme } from 'react-native';
import { nearestStops, stops, theme } from '@transport/shared';
import type { PlaceResult, Point } from '@transport/shared';
import { SearchBar } from '../../components/SearchBar';
import { StopCard } from '../../components/StopCard';
import { resolveOrigin } from '../../lib/origin';

const LOCATION_TIMEOUT_MS = 10_000;

async function getDeviceLocation(): Promise<Point | null> {
  try {
    const perm = await Location.requestForegroundPermissionsAsync();
    if (perm.status !== 'granted') return null;
    const pos = await Promise.race([
      Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }),
      new Promise<null>((resolve) => setTimeout(() => resolve(null), LOCATION_TIMEOUT_MS)),
    ]);
    return pos ? { lat: pos.coords.latitude, lng: pos.coords.longitude } : null;
  } catch {
    return null;
  }
}

export default function Nearby() {
  const p = useColorScheme() === 'dark' ? theme.dark : theme.light;
  const [place, setPlace] = useState<PlaceResult | null>(null);
  const [device, setDevice] = useState<Point | null>(null);
  const [searchKey, setSearchKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    void getDeviceLocation().then((loc) => {
      if (!cancelled) setDevice(loc);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const origin = resolveOrigin(place, device);
  const point = origin.kind === 'none' ? null : origin.point;
  const near = useMemo(() => (point ? nearestStops(stops, point, 10) : []), [point?.lat, point?.lng]); // eslint-disable-line react-hooks/exhaustive-deps

  const header = (
    <View>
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
        <Text style={[styles.prompt, { color: p.mute }]}>Search for a stop or place to see buses nearby.</Text>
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
