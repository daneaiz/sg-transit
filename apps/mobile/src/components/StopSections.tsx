import { useMemo, useState } from 'react';
import type { ComponentProps, ComponentType } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { findStop, inSingapore, nearestStops, stops, type Point } from '@transport/shared';
import { usePalette } from '../hooks/usePalette';
import { inExpoGo } from '../lib/expoGo';
import { openSettings } from '../lib/openSettings';
import { getStopsView, setStopsView, type StopsView } from '../lib/stopsView';
import type { LocationState } from '../lib/tripLocation';
import { StopCard } from './StopCard';
import type StopMapType from './StopMap';
import { Button } from './ui/Button';
import { Note } from './ui/Note';
import { PulseDot } from './ui/PulseDot';
import { Text } from './ui/Text';

const StopMap: ComponentType<ComponentProps<typeof StopMapType>> | null = inExpoGo
  ? null
  : // eslint-disable-next-line @typescript-eslint/no-require-imports
    require('./StopMap').default;

const NEAR_FEW = 5;
const NEAR_MANY = 10;

const VIEWS: { key: StopsView; label: string }[] = [
  { key: 'nearby', label: 'Nearby' },
  { key: 'map', label: 'Map' },
];

type Props = {
  /** Where to look for stops: undefined while finding out, null when unknown. */
  from: Point | null | undefined;
  location: LocationState;
  /** Asks for permission to use the location. */
  onAllow(): void;
  /** Change this value to refresh every stop shown. */
  refreshToken: number;
};

/** Tabs of bus stops: Nearby and Map. */
export function StopSections({ from, location, onAllow, refreshToken }: Props) {
  const p = usePalette();
  const [view, setShown] = useState(getStopsView);

  const choose = (next: StopsView) => {
    setStopsView(next);
    setShown(next);
  };

  return (
    <View>
      <View accessibilityRole="tablist" style={styles.tabs}>
        {VIEWS.map(({ key, label }) => (
          <Pressable
            key={key}
            onPress={() => choose(key)}
            accessibilityRole="tab"
            accessibilityState={{ selected: key === view }}
            style={[styles.tab, key === view && { borderBottomColor: p.ink }]}
          >
            <Text style={[styles.tabText, { color: key === view ? p.ink : p.mute, fontWeight: key === view ? '700' : '500' }]}>{label}</Text>
          </Pressable>
        ))}
      </View>
      {/* Only the chosen view is mounted, so the others stop polling. */}
      {view === 'nearby' ? <NearbyStops from={from} location={location} onAllow={onAllow} refreshToken={refreshToken} /> : null}
      {view === 'map' ? <MapView refreshToken={refreshToken} /> : null}
    </View>
  );
}

/** The closest stops, or why there are none. */
export function NearbyStops({ from, location, onAllow, refreshToken, titled }: Props & { /** Says what the list is, where no tab does. */ titled?: boolean }) {
  const p = usePalette();
  const [all, setAll] = useState(false);
  const lat = from?.lat;
  const lng = from?.lng;
  const near = useMemo(
    () => (lat !== undefined && lng !== undefined && inSingapore({ lat, lng }) ? nearestStops(stops, { lat, lng }, NEAR_MANY) : []),
    [lat, lng],
  );
  if (near.length === 0) {
    if (from === undefined) return <Note text="Finding stops near you…" />;
    if (from) return <Note title="No stops here" text="This app covers Singapore only." />;
    const ask = location === 'ask';
    return (
      <View style={styles.off}>
        <Note boxed title="See stops near you" text="Turn on location, or find a stop by name above.">
          <Button small label={ask ? 'Turn on location' : 'Open Settings'} onPress={ask ? onAllow : openSettings} />
        </Note>
      </View>
    );
  }
  return (
    <View>
      {titled ? (
        <View style={styles.heading}>
          <PulseDot />
          <Text accessibilityRole="header" style={[styles.headingText, { color: p.mute }]}>Stops near you</Text>
        </View>
      ) : null}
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
  const [code, setCode] = useState<string | null>(null);
  if (!StopMap) return <Note text="The map needs the full app. Expo Go can't show it." />;
  return (
    <View>
      <View style={styles.map}>
        <StopMap selected={code} onSelect={setCode} />
      </View>
      {code ? (
        <StopCard key={code} code={code} stop={findStop(stops, code)} refreshToken={refreshToken} />
      ) : (
        <Note text="Zoom in and tap a stop to see its buses." />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  tabs: { flexDirection: 'row', marginHorizontal: 20 },
  tab: { flex: 1, minHeight: 46, alignItems: 'center', justifyContent: 'center', borderBottomWidth: 3, borderBottomColor: 'transparent' },
  tabText: { fontSize: 16 },
  off: { marginTop: 20, marginBottom: 24 },
  heading: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 10, paddingHorizontal: 24 },
  headingText: { fontSize: 16, lineHeight: 20, fontWeight: '500' },
  map: { height: 420 },
  more: { minHeight: 52, justifyContent: 'center', paddingHorizontal: 20 },
  moreText: { fontSize: 17, fontWeight: '600' },
});
