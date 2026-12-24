import Constants, { ExecutionEnvironment } from 'expo-constants';
import { useMemo, useState } from 'react';
import type { ComponentProps, ComponentType } from 'react';
import { Pressable, StyleSheet, Text, View, useColorScheme } from 'react-native';
import { findStop, inSingapore, nearestStops, stops, theme, type Point } from '@transport/shared';
import { useFavourites } from '../hooks/useFavourites';
import { savedEntries } from '../lib/saved';
import { getStopsView, setStopsView, type StopsView } from '../lib/stopsView';
import { StopCard } from './StopCard';
import type StopMapType from './StopMap';

// Expo Go has no MapLibre native code, and importing MapLibre there crashes at load.
// Load the map only in our own builds; in Expo Go a message explains instead.
const inExpoGo = Constants.executionEnvironment === ExecutionEnvironment.StoreClient;
const StopMap: ComponentType<ComponentProps<typeof StopMapType>> | null = inExpoGo
  ? null
  : // eslint-disable-next-line @typescript-eslint/no-require-imports
    require('./StopMap').default;

const NEAR_FEW = 5;
const NEAR_MANY = 10;

const VIEWS: { key: StopsView; label: string }[] = [
  { key: 'nearby', label: 'Nearby' },
  { key: 'map', label: 'Map' },
  { key: 'saved', label: 'My Stops' },
];

type Props = {
  /** Where to look for stops: undefined while finding out, null when unknown. */
  from: Point | null | undefined;
  /** Change this value to refresh every stop shown. */
  refreshToken: number;
};

/** Tabs of bus stops: Nearby, Map and My Stops. */
export function StopSections({ from, refreshToken }: Props) {
  const p = useColorScheme() === 'dark' ? theme.dark : theme.light;
  const [view, setShown] = useState(getStopsView);

  const choose = (next: StopsView) => {
    setStopsView(next);
    setShown(next);
  };

  return (
    <View>
      <View accessibilityRole="tablist" style={[styles.switch, { backgroundColor: p.line }]}>
        {VIEWS.map(({ key, label }) => (
          <Pressable
            key={key}
            onPress={() => choose(key)}
            accessibilityRole="tab"
            accessibilityState={{ selected: key === view }}
            style={[styles.option, key === view && { backgroundColor: p.ink }]}
          >
            <Text style={[styles.optionText, { color: key === view ? p.bg : p.ink }]}>{label}</Text>
          </Pressable>
        ))}
      </View>
      {/* Only the chosen view is mounted, so the others stop polling. */}
      {view === 'nearby' ? <Nearby from={from} refreshToken={refreshToken} /> : null}
      {view === 'map' ? <MapView refreshToken={refreshToken} /> : null}
      {view === 'saved' ? <Saved refreshToken={refreshToken} /> : null}
    </View>
  );
}

function Saved({ refreshToken }: { refreshToken: number }) {
  const p = useColorScheme() === 'dark' ? theme.dark : theme.light;
  const { codes } = useFavourites();
  const saved = useMemo(() => savedEntries(codes, stops), [codes]);
  if (saved.length === 0) {
    return (
      <Text style={[styles.message, { color: p.mute }]}>
        No stops saved yet. Open a stop and tap ☆, or pin a bus, to keep it here.
      </Text>
    );
  }
  return saved.map((e) => <StopCard key={e.code} code={e.code} stop={e.stop} refreshToken={refreshToken} />);
}

function Nearby({ from, refreshToken }: Props) {
  const p = useColorScheme() === 'dark' ? theme.dark : theme.light;
  const [all, setAll] = useState(false);
  const lat = from?.lat;
  const lng = from?.lng;
  const near = useMemo(
    () => (lat !== undefined && lng !== undefined && inSingapore({ lat, lng }) ? nearestStops(stops, { lat, lng }, NEAR_MANY) : []),
    [lat, lng],
  );
  if (near.length === 0) {
    return (
      <Text style={[styles.message, { color: p.mute }]}>
        {from === undefined
          ? 'Finding stops near you…'
          : from
            ? 'No stops here. This app covers Singapore only.'
            : 'Turn on location to see stops near you.'}
      </Text>
    );
  }
  return (
    <View>
      {(all ? near : near.slice(0, NEAR_FEW)).map((s) => (
        <StopCard key={s.code} stop={s} km={s.km} refreshToken={refreshToken} />
      ))}
      <Pressable onPress={() => setAll(!all)} accessibilityRole="button" style={styles.more}>
        <Text style={[styles.moreText, { color: p.ink }]}>{all ? 'Show fewer stops' : 'Show more stops'}</Text>
      </Pressable>
    </View>
  );
}

function MapView({ refreshToken }: { refreshToken: number }) {
  const p = useColorScheme() === 'dark' ? theme.dark : theme.light;
  const [code, setCode] = useState<string | null>(null);
  if (!StopMap) {
    return (
      <Text style={[styles.message, { color: p.mute }]}>
        The map needs the full app. Expo Go can&apos;t show it.
      </Text>
    );
  }
  return (
    <View>
      <View style={styles.map}>
        <StopMap selected={code} onSelect={setCode} />
      </View>
      {code ? (
        <StopCard key={code} code={code} stop={findStop(stops, code)} refreshToken={refreshToken} />
      ) : (
        <Text style={[styles.message, { color: p.mute }]}>Zoom in and tap a stop to see its buses.</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  switch: { flexDirection: 'row', gap: 3, marginHorizontal: 16, marginTop: 16, marginBottom: 8, padding: 3, borderRadius: theme.radius },
  option: { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: theme.radius - 2 },
  optionText: { fontSize: 16, fontWeight: '700' },
  map: { height: 380 },
  message: { paddingHorizontal: 16, paddingVertical: 16, fontSize: 15 },
  more: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 16 },
  moreText: { fontSize: 15, fontWeight: '700' },
});
