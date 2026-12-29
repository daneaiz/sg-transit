import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { distanceKm, findStop, stops, type Point } from '@transport/shared';
import { usePalette } from '../hooks/usePalette';
import { StationCard } from './StationCard';
import { StopCard } from './StopCard';
import type { Picked } from './StopMap';
import { Appear } from './ui/Appear';
import { Text } from './ui/Text';

/** How far the panel's rounded top lies over the map. */
export const LAP = 16;

export type Hint = { title: string; detail: string };
const TAP: Hint = { title: 'Tap a bus stop or station', detail: 'See its buses or exits. Zoom in for more.' };

/** Under a map of stops: the buses of the stop tapped, or the exits of the station. The same wherever there is such a map. */
export function MapPanel({ picked, me, hint = TAP, children }: {
  picked: Picked;
  /** With nothing picked. */
  hint?: Hint;
  me: Point | null | undefined;
  /** What to do with it, below. */
  children?: ReactNode;
}) {
  const p = usePalette();
  const stop = picked && 'stop' in picked ? findStop(stops, picked.stop) : undefined;
  return (
    <View style={[styles.panel, { backgroundColor: p.bg }]}>
      <View style={styles.shown}>
        {picked === null ? (
          <Appear key={hint.title} from={0} style={styles.hint}>
            <Text style={[styles.title, { color: p.ink }]}>{hint.title}</Text>
            <Text style={[styles.detail, { color: p.mute }]}>{hint.detail}</Text>
          </Appear>
        ) : 'stop' in picked ? (
          <Appear key={picked.stop} style={styles.card}>
            <StopCard alone code={picked.stop} stop={stop} km={me && stop ? distanceKm(me, stop) : undefined} />
          </Appear>
        ) : (
          <Appear key={picked.station} style={styles.card}><StationCard name={picked.station} me={me} /></Appear>
        )}
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { marginTop: -LAP, borderTopLeftRadius: LAP, borderTopRightRadius: LAP },
  // As tall with a stop as without, so the map keeps its size.
  shown: { minHeight: 132, justifyContent: 'center' },
  hint: { paddingHorizontal: 20, gap: 2 },
  // As in the cards that take its place.
  title: { fontSize: 17, fontWeight: '600' },
  detail: { fontSize: 15 },
  // The same room below as the cards have above.
  card: { paddingBottom: 16 },
});
