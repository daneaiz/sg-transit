import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { distanceKm, formatKm, stops, theme, type BusStop, type Point } from '@transport/shared';
import { useDeviceLocation } from '../hooks/useDeviceLocation';
import { useFavourites } from '../hooks/useFavourites';
import { usePalette } from '../hooks/usePalette';
import { recentStops, useRecentStops } from '../hooks/useRecentPlaces';
import { goBack } from '../lib/goBack';
import { savedNearest, stopOf } from '../lib/recentPlaces';
import { savedEntries } from '../lib/saved';
import { stopAsPlace } from '../lib/search';
import { Field, StopResults } from './trip/Planner';
import { ClearableHead, Row } from './trip/WhereTo';
import { Appear } from './ui/Appear';
import { Icon } from './ui/Icons';
import { Note } from './ui/Note';
import { Press } from './ui/Press';
import { SectionHead } from './ui/SectionHead';

const MOVED_KM = 0.1;

/** Finds a bus stop by name or number, on a screen of its own. */
export function StopSearch() {
  const p = usePalette();
  const insets = useSafeAreaInsets();
  const { device } = useDeviceLocation();
  const [query, setQuery] = useState('');
  // Measured anew only after a real move, so that rows do not trade places under the finger.
  const [at, setAt] = useState<Point | null>(device ?? null);
  if (device && (!at || distanceKm(at, device) > MOVED_KM)) setAt(device);
  const open = (s: BusStop) => {
    void recentStops.add(stopAsPlace(s));
    router.push(`/stop/${s.code}`);
  };
  return (
    <View style={[styles.fill, { paddingTop: insets.top + 8, backgroundColor: p.bg }]}>
      <View style={styles.top}>
        <View style={[styles.field, { backgroundColor: p.panel }]}>
          <Icon name="search" size={20} color={p.mute} />
          <Field label="Find a bus stop" placeholder="Stop name or number" value={query} onChange={setQuery} autoFocus />
        </View>
        <Press onPress={goBack} accessibilityRole="button" accessibilityLabel="Close" style={[styles.close, { backgroundColor: p.panel }]}>
          <Icon name="x" color={p.ink} />
        </Press>
      </View>
      <ScrollView
        style={styles.fill}
        contentContainerStyle={{ paddingTop: 16, paddingBottom: insets.bottom + 24 }}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        automaticallyAdjustKeyboardInsets
      >
        {query.trim() ? <StopResults query={query} from={at} onPick={open} /> : <Known from={at} onPick={open} />}
      </ScrollView>
    </View>
  );
}

/** Before anything is typed: the stops last found here, then the saved ones, nearest first. */
function Known({ from, onPick }: { from: Point | null; onPick(s: BusStop): void }) {
  const recent = useRecentStops();
  const { codes } = useFavourites();
  const saved = useMemo(
    () => savedNearest(savedEntries(codes, stops).flatMap((e) => (e.stop ? [e.stop] : [])), from, recent ?? []),
    [codes, from, recent],
  );
  if (!recent) return null;
  if (recent.length === 0 && saved.length === 0) return <Note text="Type part of the stop’s name, or the 5-digit number on its sign." />;
  return (
    <Appear key={recent.length > 0 ? 'recent' : 'saved'}>
      {recent.length > 0 ? (
        <View style={styles.section}>
          <ClearableHead title="Recent" label="Clear recent stops" onClear={() => void recentStops.clear()} />
          {recent.map((pl) => {
            const s = stopOf(pl);
            return s ? <Row key={s.code} icon="clock" title={s.name} detail={`Stop ${s.code}, ${s.road}`} onPress={() => onPick(s)} /> : null;
          })}
        </View>
      ) : null}
      {saved.length > 0 ? (
        <View style={styles.section}>
          <SectionHead title="Saved" />
          {/* A new order fades in, rather than have rows jump. */}
          <Appear key={saved.map(({ stop }) => stop.code).join()} from={0}>
            {saved.map(({ stop: s, km }) => (
              <Row
                key={s.code}
                icon="bookmark"
                title={s.name}
                detail={`Stop ${s.code}, ${s.road}`}
                far={km === null ? undefined : formatKm(km)}
                onPress={() => onPick(s)}
              />
            ))}
          </Appear>
        </View>
      ) : null}
    </Appear>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 20 },
  field: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, paddingLeft: 16, borderRadius: theme.radius },
  close: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  section: { marginBottom: 20 },
});
