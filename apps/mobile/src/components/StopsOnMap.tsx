import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { findStop, stops, type Point } from '@transport/shared';
import { usePullUp } from '../hooks/usePullUp';
import type { LocationState } from '../lib/tripLocation';
import { LAP, MapPanel } from './MapPanel';
import { STRIP } from './PlacesDrawer';
import type { Picked } from './StopMap';
import { StopMap } from './StopSections';
import { StopPull, usualPeek } from './StopPull';
import { Note } from './ui/Note';

/**
 * Every stop and station on a map that fills its place. Under it, the exits of the station tapped, or over its foot a card
 * with the buses of the stop, to pull up for where they go.
 */
export function StopsOnMap({ from, location, onLocate, refreshToken }: {
  /** Where the rider is: undefined while finding out, null when unknown. */
  from: Point | null | undefined;
  location: LocationState;
  /** Looks for the phone, asking for permission if need be. */
  onLocate(): Promise<Point | null>;
  /** Change this value to refresh the stop shown. */
  refreshToken: number;
}) {
  const [picked, setPicked] = useState<Picked>(null);
  const code = picked && 'stop' in picked ? picked.stop : null;
  // The panel keeps what it had under the card of a stop, and with it the map its size.
  const [under, setUnder] = useState<Picked>(null);
  if (code === null && under !== picked) setUnder(picked);

  const [room, setRoom] = useState(0);
  const [map, setMap] = useState(0);
  /** How much of the card shows while closed. */
  const [peek, setPeek] = useState(usualPeek);
  const height = Math.max(room - STRIP, peek);
  const pull = usePullUp(height - peek);

  if (!StopMap) return <Note text="The map needs the full app. Expo Go can't show it." />;
  return (
    <View style={styles.all} onLayout={(e) => setRoom(e.nativeEvent.layout.height)}>
      <View style={styles.fill} onLayout={(e) => setMap(e.nativeEvent.layout.height)}>
        <StopMap
          picked={picked} me={from ?? null} location={location} onLocate={onLocate} foot={LAP} stopFoot={Math.max(peek - (room - map), LAP)}
          onPick={(next) => {
            // Pulled up, a tap on what is left of the map puts the card back down first.
            if (pull.open) pull.settle(false);
            if (next || !pull.open) setPicked(next);
          }}
        />
      </View>
      <View accessibilityElementsHidden={code !== null} importantForAccessibility={code === null ? 'auto' : 'no-hide-descendants'}>
        <MapPanel picked={under} me={from} />
      </View>
      <StopPull code={code} stop={code === null ? undefined : findStop(stops, code)} me={from} refreshToken={refreshToken} height={height} peek={peek} onPeek={setPeek} pull={pull} />
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  // The rest of the card lies below, out of sight.
  all: { flex: 1, overflow: 'hidden' },
});
