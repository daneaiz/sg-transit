import type { ComponentType, ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { BADGES, theme } from '@transport/shared';
import type { TripResultData } from '../../hooks/questStore';
import { usePalette } from '../../hooks/usePalette';
import { inExpoGo } from '../../lib/expoGo';
import { noXpNote, resultHeadline, rideLabels } from '../../lib/rideView';
import { Button } from '../ui/Button';
import { LineTag, Plate } from '../ui/Plate';
import { Text } from '../ui/Text';
import type { ResultMapProps } from './ResultMap';

const ResultMap: ComponentType<ResultMapProps> | null = inExpoGo
  ? null
  : // eslint-disable-next-line @typescript-eslint/no-require-imports
    require('./ResultMap').default;

type Props = { result: TripResultData; onDone(): void; /** Leads on to planning the next trip. */ onPlan(): void };

/** What a trip came to: where it went, the XP, and what is new. */
export function TripResult({ result, onDone, onPlan }: Props) {
  const p = usePalette();
  const insets = useSafeAreaInsets();
  const { entry, facts, ridden, newBadges, level, sample } = result;
  const note = noXpNote(entry, sample);
  const badges = BADGES.filter((b) => newBadges.includes(b.id)).map((b) => b.name);
  const map = ResultMap && ridden.length > 0;
  const early = !entry.finished && !entry.ride && !sample;
  return (
    <View style={[styles.fill, { backgroundColor: p.bg }]}>
      {map ? <StatusBar style="dark" /> : null}
      {map ? <View style={styles.map}><ResultMap ridden={ridden} top={insets.top} /></View> : null}
      <ScrollView style={styles.fill} contentContainerStyle={[styles.content, !map && { paddingTop: insets.top + 24 }]}>
        <View style={styles.top}>
          <Text accessibilityRole="header" style={[styles.headline, { color: p.ink }]}>{resultHeadline(entry)}</Text>
          {entry.points > 0 ? (
            <Text
              condensed
              accessibilityLabel={sample ? `Would have earned ${entry.points} XP` : `Earned ${entry.points} XP`}
              style={[styles.xp, sample ? { color: p.ink, backgroundColor: p.panel } : styles.earned]}
            >
              +{entry.points} XP
            </Text>
          ) : null}
        </View>
        {note ? <Text style={[styles.note, { color: p.mute }]}>{note}</Text> : null}

        <View style={[styles.facts, { borderTopColor: p.line }]}>
          {facts.newStops > 0 ? <Fact label="New stops lit"><Value>{facts.newStops}</Value></Fact> : null}
          {facts.firstRides.length > 0 ? (
            <Fact label={facts.firstRides.length === 1 ? 'First ride' : 'First rides'}>
              <View style={styles.plates}>
                {facts.firstRides.map((key) => {
                  const [name] = rideLabels([key]);
                  return key.startsWith('mrt:') ? <LineTag key={key} line={name} /> : <Plate key={key} size="small" label={name} />;
                })}
              </View>
            </Fact>
          ) : null}
          {badges.length > 0 ? (
            <Fact label={badges.length === 1 ? 'Badge earned' : 'Badges earned'}><Value>{badges.join(', ')}</Value></Fact>
          ) : null}
          {level ? <Fact label="Level"><Value>{level.from} to {level.to}</Value></Fact> : null}
          {facts.km > 0 ? <Fact label="Distance"><Value>{facts.km.toFixed(1)} km</Value></Fact> : null}
        </View>
      </ScrollView>
      <View style={[styles.actions, { paddingBottom: insets.bottom + 12 }]}>
        {early ? <Button label="Plan another trip" onPress={onPlan} /> : null}
        <Button label="Back to the map" plain={early} onPress={onDone} />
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

function Value({ children }: { children: ReactNode }) {
  const p = usePalette();
  return <Text style={[styles.value, { color: p.ink }]}>{children}</Text>;
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  map: { height: '42%' },
  content: { padding: 20, paddingTop: 24 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  headline: { flex: 1, fontSize: 29, lineHeight: 34, fontWeight: '700' },
  xp: { paddingHorizontal: 10, paddingVertical: 2, borderRadius: 4, overflow: 'hidden', fontSize: 38, lineHeight: 50 },
  earned: { color: theme.onAccent, backgroundColor: theme.accent },
  note: { marginTop: 10, fontSize: 16, lineHeight: 21 },
  facts: { marginTop: 18, borderTopWidth: 1 },
  fact: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 16, minHeight: 49, paddingVertical: 10, borderBottomWidth: 1 },
  label: { fontSize: 17 },
  value: { flexShrink: 1, fontSize: 17, fontWeight: '700', textAlign: 'right' },
  plates: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', gap: 6 },
  actions: { paddingHorizontal: 20, paddingTop: 8 },
});
