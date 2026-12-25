import type { ComponentType, ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import type { TripResultData } from '../../hooks/questStore';
import { useCountUp } from '../../hooks/useCountUp';
import { usePalette } from '../../hooks/usePalette';
import { badgeTitle, earnedBadges } from '../../lib/badges';
import { inExpoGo } from '../../lib/expoGo';
import { noXpNote, resultHeadline, rideLabels } from '../../lib/rideView';
import { Appear } from '../ui/Appear';
import { Button } from '../ui/Button';
import { LineTag, Plate } from '../ui/Plate';
import { Text } from '../ui/Text';
import type { ResultMapProps } from './ResultMap';
import { Sticker } from './Sticker';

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
  const xp = useCountUp(entry.points, newBadges.length > 0 || level !== undefined);
  const note = noXpNote(entry, sample);
  const map = ResultMap && ridden.length > 0;
  const early = !entry.finished && !entry.ride && !sample;
  return (
    <View style={[styles.fill, { backgroundColor: p.bg }]}>
      {map ? <StatusBar style="dark" /> : null}
      {map ? <View style={styles.map}><ResultMap ridden={ridden} top={insets.top} /></View> : null}
      <ScrollView style={styles.fill} contentContainerStyle={[styles.content, !map && { paddingTop: insets.top + 24 }]}>
        <Appear><Text accessibilityRole="header" style={[styles.headline, { color: p.ink }]}>{resultHeadline(entry)}</Text></Appear>
        {entry.points > 0 ? (
          <Text
            condensed
            accessibilityLabel={sample ? `Would have earned ${entry.points} XP` : `Earned ${entry.points} XP`}
            style={[styles.xp, { color: p.ink }]}
          >
            +{xp} XP
          </Text>
        ) : null}
        {note ? <Text style={[styles.note, { color: p.mute }]}>{note}</Text> : null}

        <Appear delay={350} from={14} style={[styles.facts, { borderTopColor: p.line }]}>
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
          {earnedBadges(newBadges).map(({ badge, level: at }) => (
            <Fact key={badge.id} label={badgeTitle(badge, at)}><Sticker id={badge.id} level={at} size={64} /></Fact>
          ))}
          {level ? <Fact label="Level"><Value>{level.from} to {level.to}</Value></Fact> : null}
          {facts.km > 0 ? <Fact label="Distance"><Value>{facts.km.toFixed(1)} km</Value></Fact> : null}
        </Appear>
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
  map: { height: '44%' },
  content: { padding: 20, paddingTop: 24 },
  headline: { fontSize: 24, lineHeight: 28, fontWeight: '700' },
  xp: { marginTop: 4, fontSize: 60, lineHeight: 64, fontVariant: ['tabular-nums'] },
  note: { marginTop: 10, fontSize: 16, lineHeight: 21 },
  facts: { marginTop: 18, borderTopWidth: 1 },
  fact: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 16, minHeight: 49, paddingVertical: 10, borderBottomWidth: 1 },
  label: { flexShrink: 1, fontSize: 17 },
  value: { flexShrink: 1, fontSize: 17, fontWeight: '700', textAlign: 'right' },
  plates: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', gap: 6 },
  actions: { paddingHorizontal: 20, paddingTop: 8 },
});
