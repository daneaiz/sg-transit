import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { distanceKm, findStop, formatKm, stops, type PlaceResult, type Point } from '@transport/shared';
import { usePalette } from '../../hooks/usePalette';
import { placeDetail, stationAsPlace, stopAsPlace } from '../../lib/search';
import { findStation } from '../../lib/stationMap';
import type { LocationState } from '../../lib/tripLocation';
import type { Picked } from '../StopMap';
import { StopMap } from '../StopSections';
import { Appear } from '../ui/Appear';
import { Button } from '../ui/Button';
import { Icon } from '../ui/Icons';
import { Press } from '../ui/Press';
import { Text } from '../ui/Text';

/** Expo Go has no map to pick on. */
export const canPickOnMap = StopMap !== null;

/** How far the panel's rounded top lies over the map. */
const LAP = 16;

function placeOf(picked: Picked): PlaceResult | null {
  if (!picked) return null;
  if ('stop' in picked) {
    const stop = findStop(stops, picked.stop);
    return stop ? stopAsPlace(stop) : null;
  }
  const station = findStation(picked.station);
  return station ? stationAsPlace(station) : null;
}

/** A map to pick one end of the trip on: tap a stop or station, then the button. */
export function PickOnMap({ end, me, location, onLocate, onPick, onClose }: {
  end: 'start' | 'destination';
  me: Point | null;
  location: LocationState;
  /** Looks for the phone, asking for permission if need be. */
  onLocate(): Promise<Point | null>;
  onPick(pl: PlaceResult): void;
  onClose(): void;
}) {
  const p = usePalette();
  const insets = useSafeAreaInsets();
  const [picked, setPicked] = useState<Picked>(null);
  const place = placeOf(picked);
  return (
    <View style={[styles.fill, { backgroundColor: p.bg }]}>
      <View style={[styles.top, { paddingTop: insets.top + 12 }]}>
        <Text accessibilityRole="header" style={[styles.title, { color: p.ink }]}>{end === 'start' ? 'Where from?' : 'Where to?'}</Text>
        <Press onPress={onClose} accessibilityRole="button" accessibilityLabel="Close the map" style={[styles.close, { backgroundColor: p.panel }]}>
          <Icon name="x" size={22} color={p.ink} />
        </Press>
      </View>
      <View style={styles.fill}>
        {StopMap ? <StopMap picked={picked} onPick={setPicked} me={me} location={location} onLocate={onLocate} foot={LAP} /> : null}
      </View>
      {/* As tall with a stop as without, so the map keeps its size. */}
      <View style={[styles.panel, { backgroundColor: p.bg, paddingBottom: insets.bottom + 10 }]}>
        <Appear key={place ? place.address + place.building : 'none'} style={styles.said}>
          <View accessible accessibilityLiveRegion="polite">
            <View style={styles.head}>
              <Text style={[styles.name, { color: p.ink }]} numberOfLines={1}>{place ? place.building : 'Tap a bus stop or station'}</Text>
              {place && me ? <Text style={[styles.detail, { color: p.mute }]}>{formatKm(distanceKm(me, place))}</Text> : null}
            </View>
            <Text style={[styles.detail, { color: p.mute }]} numberOfLines={1}>{place ? placeDetail(place) : 'Zoom in to see more stops.'}</Text>
          </View>
        </Appear>
        <Button label={end === 'start' ? 'Start here' : 'Go here'} disabled={!place} onPress={() => place && onPick(place)} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingHorizontal: 20, paddingBottom: 12 },
  title: { flexShrink: 1, fontSize: 26, lineHeight: 32, fontWeight: '700' },
  close: { width: 44, height: 44, marginVertical: -3, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  panel: { marginTop: -LAP, paddingTop: 18, paddingHorizontal: 20, borderTopLeftRadius: LAP, borderTopRightRadius: LAP },
  said: { marginBottom: 14 },
  head: { flexDirection: 'row', alignItems: 'baseline', gap: 12 },
  name: { flex: 1, fontSize: 19, lineHeight: 25, fontWeight: '700' },
  detail: { fontSize: 16, lineHeight: 22 },
});
