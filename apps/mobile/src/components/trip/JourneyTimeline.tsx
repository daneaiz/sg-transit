import { Fragment, type ReactNode } from 'react';
import { StyleSheet, Text, View, useColorScheme } from 'react-native';
import { theme, type TripLeg } from '@transport/shared';
import { legLabel, legStops, lineColor } from '../../lib/tripPlanner';
import { LegChip } from './LegChip';

type Props = {
  legs: TripLeg[];
  from: string;
  to: string;
  /** More to show under a leg. */
  extra(leg: TripLeg, index: number): ReactNode;
};

/** The journey top to bottom: places as dots on a line, and between them how to get to the next one. */
export function JourneyTimeline({ legs, from, to, extra }: Props) {
  return (
    <View style={styles.list}>
      <Place name={from} kind="start" />
      {legs.map((leg, i) => {
        const last = i === legs.length - 1;
        return (
          // Not a View: places must be siblings of the legs to sit above their lines.
          <Fragment key={i}>
            <Leg leg={leg}>{extra(leg, i)}</Leg>
            <Place name={last ? to : leg.towards} kind={last ? 'end' : 'change'} />
          </Fragment>
        );
      })}
    </View>
  );
}

function Place({ name, kind }: { name: string; kind: 'start' | 'change' | 'end' }) {
  const p = useColorScheme() === 'dark' ? theme.dark : theme.light;
  return (
    <View style={styles.place}>
      <View style={styles.rail}>
        <View
          style={[
            styles.dot,
            { borderColor: kind === 'end' ? theme.highlight : p.ink, backgroundColor: kind === 'end' ? theme.highlight : p.bg },
          ]}
        />
      </View>
      <Text style={[styles.name, { color: p.ink }]}>{name}</Text>
    </View>
  );
}

function Leg({ leg, children }: { leg: TripLeg; children: ReactNode }) {
  const p = useColorScheme() === 'dark' ? theme.dark : theme.light;
  const walk = leg.mode === 'walk';
  return (
    <View style={styles.leg}>
      <View style={styles.rail}>
        {walk ? (
          <View style={styles.walkLine}>
            {Array.from({ length: WALK_DOTS }, (_, i) => (
              <View key={i} style={[styles.step, { backgroundColor: p.mute }]} />
            ))}
          </View>
        ) : (
          <View style={[styles.rideLine, { backgroundColor: leg.mode === 'mrt' ? lineColor(leg.service) : p.ink }]} />
        )}
      </View>
      <View style={styles.detail}>
        {walk ? (
          <Text style={[styles.soft, { color: p.mute }]}>{legLabel(leg)}</Text>
        ) : (
          <View accessible style={styles.ride}>
            <LegChip leg={leg} />
            <Text style={[styles.soft, { color: p.mute }]}>{legStops(leg)} · {leg.minutes} min</Text>
          </View>
        )}
        {children}
      </View>
    </View>
  );
}

/** How far a leg's line runs on under the place above and below it. */
const REACH = 14;
/** Enough for a tall leg: those that do not fit are cut off. */
const WALK_DOTS = 20;

const styles = StyleSheet.create({
  list: { paddingHorizontal: 12, paddingTop: 12, paddingBottom: 8 },
  // Above the lines, which run on beneath the dots.
  place: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 28, zIndex: 1 },
  rail: { width: 16, alignItems: 'center' },
  dot: { width: 14, height: 14, borderRadius: 7, borderWidth: 3 },
  name: { flex: 1, fontSize: 16, fontWeight: '700' },
  leg: { flexDirection: 'row', gap: 12 },
  detail: { flex: 1, gap: 10, paddingTop: 4, paddingBottom: 14 },
  ride: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  soft: { fontSize: 14 },
  rideLine: { position: 'absolute', top: -REACH, bottom: -REACH, width: 5 },
  walkLine: { position: 'absolute', top: 0, bottom: 0, gap: 5, overflow: 'hidden' },
  step: { width: 4, height: 4, borderRadius: 2 },
});
