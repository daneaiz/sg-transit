import { useEffect, useState, type ComponentType, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { PlaceResult } from '@transport/shared';
import type { TripResultData } from '../../hooks/questStore';
import { usePalette } from '../../hooks/usePalette';
import { savedTrips, toggleTrip, useSavedList } from '../../hooks/useSaved';
import { inExpoGo } from '../../lib/expoGo';
import { tick, twoPulses } from '../../lib/haptics';
import { resultHeadline, resultSound } from '../../lib/rideView';
import { newTrip, tripKey } from '../../lib/savedThings';
import { play } from '../../lib/sounds';
import type { ResultMapProps } from '../trip/ResultMap';
import { Appear, Pop } from '../ui/Appear';
import { Button } from '../ui/Button';
import { BookmarkIcon } from '../ui/Icons';
import { LineTag, Plate } from '../ui/Plate';
import { Press } from '../ui/Press';
import { Text } from '../ui/Text';

const ResultMap: ComponentType<ResultMapProps> | null = inExpoGo
  ? null
  : // eslint-disable-next-line @typescript-eslint/no-require-imports
    require('../trip/ResultMap').default;

/** ends: where the trip was planned from and to, if this phone still knows. from null: where the phone was. */
type Props = { result: TripResultData; ends: { from: PlaceResult | null; to: PlaceResult } | null; onDone(): void; onPlan(): void };

/** A trip that is over: where it got to, how long it took and what was ridden. It can be saved to make again. */
export function LightResult({ result, ends, onDone, onPlan }: Props) {
  const p = usePalette();
  const insets = useSafeAreaInsets();
  const { entry, facts, end, plan, totals } = result;
  const { minutes, stops, rides, ways } = totals;
  const map = ResultMap && ways.length > 0;
  const early = !entry.finished && !entry.ride;

  const [sound] = useState(() => resultSound(entry, facts));
  useEffect(() => {
    if (!sound) return;
    twoPulses();
    play('done');
  }, [sound]);

  // Without the place itself, as after the app was closed on the way, the end of the trip does.
  const to = ends?.to ?? (end && { building: entry.to, address: '', postcode: '', ...end });
  const trip = entry.finished && to ? newTrip(ends?.from ?? null, to, null, plan) : null;
  const saved = useSavedList(savedTrips).items.find((t) => trip && tripKey(t) === tripKey(trip));

  const buses = rides.some((r) => r.mode === 'bus'), trains = rides.some((r) => r.mode === 'mrt');
  const one = rides.length === 1;
  return (
    <View style={[styles.fill, { backgroundColor: p.bg }]}>
      {map ? <View style={styles.map}><ResultMap ridden={ways} top={insets.top} /></View> : null}
      <ScrollView style={styles.fill} contentContainerStyle={[styles.content, !map && { paddingTop: insets.top + 24 }]}>
        <Appear>
          <Text accessibilityRole="header" style={[styles.headline, { color: p.ink }]}>{resultHeadline(entry)}</Text>
          <Text style={[styles.took, { color: p.mute }]}>{minutes} min{entry.finished ? ', door to door' : ' on the way'}</Text>
        </Appear>
        <Appear delay={200} from={14} style={[styles.facts, { borderTopColor: p.line }]}>
          <Fact label={buses && trains ? 'Buses and trains' : trains ? (one ? 'Train' : 'Trains') : one ? 'Bus' : 'Buses'}>
            <View style={styles.plates}>
              {rides.map((r, i) => (r.mode === 'mrt' ? <LineTag key={i} line={r.service} /> : <Plate key={i} label={r.service} />))}
            </View>
          </Fact>
          <Fact label={buses && trains ? 'Stops and stations' : trains ? 'Stations' : 'Stops'}>
            <Text style={[styles.value, { color: p.ink }]}>{stops}</Text>
          </Fact>
        </Appear>
      </ScrollView>
      <View style={[styles.actions, { paddingBottom: insets.bottom + 12 }]}>
        {early ? <Button label="Plan another trip" onPress={onPlan} /> : null}
        <Button label={early ? 'Back to the map' : 'Done'} plain={early} onPress={onDone} />
        {trip ? (
          <Press
            sound={saved ? 'tap' : 'save'}
            onPress={() => {
              tick();
              void toggleTrip(saved ?? trip);
            }}
            accessibilityRole="button"
            accessibilityHint={saved ? 'Removes it from Saved' : undefined}
            style={styles.save}
          >
            <Pop on={!!saved} by={1.1}>
              <Appear key={saved ? 'saved' : 'save'} from={0} style={styles.saveWords}>
                <BookmarkIcon size={20} color={p.ink} filled={!!saved} />
                <Text style={[styles.saveText, { color: p.ink }]}>{saved ? 'Trip saved' : 'Save this trip'}</Text>
              </Appear>
            </Pop>
          </Press>
        ) : null}
      </View>
    </View>
  );
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  const p = usePalette();
  return (
    <View style={[styles.fact, { borderBottomColor: p.line }]}>
      <Text style={[styles.label, { color: p.ink }]}>{label}</Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  map: { height: '44%' },
  content: { padding: 20, paddingTop: 22 },
  headline: { fontSize: 32, lineHeight: 36, fontWeight: '700' },
  took: { marginTop: 6, fontSize: 17, lineHeight: 22 },
  facts: { marginTop: 18, marginHorizontal: -20, borderTopWidth: 1 },
  fact: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 16, minHeight: 52, paddingHorizontal: 20, paddingVertical: 10, borderBottomWidth: 1 },
  label: { flexShrink: 1, fontSize: 17 },
  value: { fontSize: 17, fontWeight: '700' },
  plates: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'flex-end', gap: 6 },
  actions: { paddingHorizontal: 20, paddingTop: 8 },
  save: { minHeight: 48, marginTop: 6, alignItems: 'center', justifyContent: 'center' },
  saveWords: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  saveText: { fontSize: 17, fontWeight: '600' },
});
