import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { findStop, stops, type PlaceResult, type Point } from '@transport/shared';
import { usePalette } from '../../hooks/usePalette';
import { stopOf } from '../../lib/recentPlaces';
import { placeDetail, placeName, stationAsPlace, stopAsPlace } from '../../lib/search';
import { findStation } from '../../lib/stationMap';
import type { LocationState } from '../../lib/tripLocation';
import { LAP, MapPanel, type Hint } from '../MapPanel';
import type { Picked } from '../StopMap';
import { StopMap } from '../StopSections';
import { Button } from '../ui/Button';
import { Icon } from '../ui/Icons';
import { Press } from '../ui/Press';
import { Text } from '../ui/Text';
import { MapSearch, SEARCH_REACH, type MapResults } from './MapSearch';
import { Toast, type ToastMessage } from './Toast';

/** Expo Go has no map to pick on. */
export const canPickOnMap = StopMap !== null;

function placeOf(picked: Picked): PlaceResult | null {
  if (!picked) return null;
  if ('stop' in picked) {
    const stop = findStop(stops, picked.stop);
    return stop ? stopAsPlace(stop) : null;
  }
  const station = findStation(picked.station);
  return station ? stationAsPlace(station) : null;
}

const LIFTED: Hint = { title: 'Let go to drop the pin', detail: 'It lands on the nearest stop or station.' };
const EMPTY: Hint = { title: 'Drag the map, or tap a stop', detail: 'The pin lands on the nearest stop or station.' };

/** A map to pick one end of the trip on: move it under the pin, or tap a stop or station, then the button. */
export function PickOnMap({ end, first, me, location, onLocate, onPick, onClose, search, toast, onToastGone }: {
  end: 'start' | 'destination';
  /** What the pin is on to begin with. */
  first: Picked;
  me: Point | null;
  location: LocationState;
  /** Looks for the phone, asking for permission if need be. */
  onLocate(): Promise<Point | null>;
  onPick(pl: PlaceResult): void;
  onClose(): void;
  /** Adds a field to search with, and what it lists. */
  search?: { placeholder: string; results: MapResults };
  toast: ToastMessage | null;
  onToastGone(): void;
}) {
  const p = usePalette();
  const insets = useSafeAreaInsets();
  const [picked, setPicked] = useState(first);
  const [lifted, setLifted] = useState(false);
  // What a search led to. It has the pin on it until the map is moved or something is tapped, stop or not.
  const [found, setFound] = useState<PlaceResult | null>(null);
  const [searching, setSearching] = useState(false);
  const place = found ?? placeOf(picked);
  const choose = (pl: PlaceResult) => {
    const stop = stopOf(pl);
    setPicked(stop ? { stop: stop.code } : null);
    setLifted(false);
    // A new object, so that the same place again is gone to again.
    setFound({ ...pl });
  };
  const said: Hint = lifted ? LIFTED : found ? { title: placeName(found), detail: placeDetail(found) } : EMPTY;
  return (
    <View style={[styles.fill, { backgroundColor: p.bg }]}>
      <View style={[styles.top, { paddingTop: insets.top + 12 }]}>
        <Text accessibilityRole="header" style={[styles.title, { color: p.ink }]}>{end === 'start' ? 'Where from?' : 'Where to?'}</Text>
        <Press onPress={onClose} accessibilityRole="button" accessibilityLabel="Close the map" style={[styles.close, { backgroundColor: p.panel }]}>
          <Icon name="x" size={22} color={p.ink} />
        </Press>
      </View>
      <View style={styles.fill}>
        <View style={styles.fill} accessibilityElementsHidden={searching} importantForAccessibility={searching ? 'no-hide-descendants' : 'auto'}>
          <View style={styles.fill}>
            {StopMap ? (
              <StopMap
                picked={picked} me={me} location={location} onLocate={onLocate} foot={LAP} over={search ? SEARCH_REACH : 0}
                onPick={(next) => {
                  setPicked(next);
                  setFound(null);
                  setLifted(false);
                }}
                aim={{
                  first,
                  to: found,
                  onLift: () => {
                    setPicked(null);
                    setFound(null);
                    setLifted(true);
                  },
                }}
              />
            ) : null}
            <View pointerEvents="none" style={[styles.toast, search && { top: SEARCH_REACH }]}><Toast navy toast={toast} onGone={onToastGone} /></View>
          </View>
          <MapPanel picked={picked} me={me} hint={said}>
            <View style={{ paddingHorizontal: 20, paddingBottom: insets.bottom + 10 }}>
              <Button label={end === 'start' ? 'Start here' : 'Go here'} disabled={!place} onPress={() => place && onPick(place)} />
            </View>
          </MapPanel>
        </View>
        {search ? <MapSearch open={searching} onOpen={setSearching} {...search} onPick={choose} /> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  toast: { position: 'absolute', left: 0, right: 0, top: 0 },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingHorizontal: 20, paddingBottom: 12 },
  title: { flexShrink: 1, fontSize: 26, lineHeight: 32, fontWeight: '700' },
  close: { width: 44, height: 44, marginVertical: -3, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
});
