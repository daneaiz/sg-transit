import { useMemo, useState } from 'react';
import type { ComponentProps, ComponentType } from 'react';
import { StyleSheet, View } from 'react-native';
import { findStop, inSingapore, nearestStops, stops, type Point } from '@transport/shared';
import { usePalette } from '../hooks/usePalette';
import { inExpoGo } from '../lib/expoGo';
import { openSettings } from '../lib/openSettings';
import type { LocationState } from '../lib/tripLocation';
import { StopCard } from './StopCard';
import type StopMapType from './StopMap';
import { Appear } from './ui/Appear';
import { Button } from './ui/Button';
import { LoadingNote } from './ui/Loading';
import { Note } from './ui/Note';
import { PulseDot } from './ui/PulseDot';
import { Press } from './ui/Press';
import { Text } from './ui/Text';

const StopMap: ComponentType<ComponentProps<typeof StopMapType>> | null = inExpoGo
  ? null
  : // eslint-disable-next-line @typescript-eslint/no-require-imports
    require('./StopMap').default;

const NEAR_FEW = 5;
const NEAR_MANY = 10;

type Props = {
  /** Where to look for stops: undefined while finding out, null when unknown. */
  from: Point | null | undefined;
  location: LocationState;
  /** Asks for permission to use the location. */
  onAllow(): void;
  /** Change this value to refresh every stop shown. */
  refreshToken: number;
};

/** The closest stops, or why there are none. */
export function NearbyStops({ from, location, onAllow, refreshToken, titled }: Props & { /** Says what the list is, where nothing else does. */ titled?: boolean }) {
  const p = usePalette();
  const [all, setAll] = useState(false);
  const lat = from?.lat;
  const lng = from?.lng;
  const near = useMemo(
    () => (lat !== undefined && lng !== undefined && inSingapore({ lat, lng }) ? nearestStops(stops, { lat, lng }, NEAR_MANY) : []),
    [lat, lng],
  );
  if (near.length === 0) {
    if (from === undefined) return <LoadingNote text="Finding stops near you" />;
    if (from) return <Note title="No stops here" text="This app covers Singapore only." />;
    const ask = location === 'ask';
    return (
      <View style={styles.off}>
        <Note boxed title="See stops near you" text="Turn on location, or search for a stop.">
          <Button small label={ask ? 'Turn on location' : 'Open Settings'} onPress={ask ? onAllow : openSettings} />
        </Note>
      </View>
    );
  }
  return (
    <Appear>
      {titled ? (
        <View style={styles.heading}>
          <PulseDot />
          <Text accessibilityRole="header" style={[styles.headingText, { color: p.mute }]}>Stops near you</Text>
        </View>
      ) : null}
      {(all ? near : near.slice(0, NEAR_FEW)).map((s) => (
        <StopCard key={s.code} stop={s} km={s.km} refreshToken={refreshToken} />
      ))}
      <Press onPress={() => setAll(!all)} accessibilityRole="button" style={styles.more}>
        <Text style={[styles.moreText, { color: p.ink }]}>{all ? 'Show fewer stops' : 'Show more stops'}</Text>
      </Press>
    </Appear>
  );
}

/** Every stop on a map that fills its place, with the buses of the one tapped under it. */
export function StopsOnMap({ refreshToken }: { refreshToken: number }) {
  const [code, setCode] = useState<string | null>(null);
  if (!StopMap) return <Note text="The map needs the full app. Expo Go can't show it." />;
  return (
    <View style={styles.fill}>
      <View style={styles.fill}>
        <StopMap selected={code} onSelect={setCode} />
      </View>
      <View style={styles.picked}>
        {code ? (
          <Appear key={code}><StopCard code={code} stop={findStop(stops, code)} refreshToken={refreshToken} /></Appear>
        ) : (
          <Note text="Zoom in and tap a stop to see its buses." />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  off: { marginTop: 20, marginBottom: 24 },
  heading: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 10, paddingHorizontal: 24 },
  headingText: { fontSize: 16, lineHeight: 20, fontWeight: '500' },
  fill: { flex: 1 },
  // As tall with a stop as without, so the map keeps its size.
  picked: { minHeight: 132, justifyContent: 'center' },
  more: { minHeight: 52, justifyContent: 'center', paddingHorizontal: 20 },
  moreText: { fontSize: 17, fontWeight: '600' },
});
