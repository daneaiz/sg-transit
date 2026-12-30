import { Fragment, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { theme, type TripLeg } from '@transport/shared';
import { usePalette } from '../../hooks/usePalette';
import { lightApp } from '../../lib/flavour';
import { legLabel, legStops, lineColor } from '../../lib/tripPlanner';
import { Glow } from '../ui/Glow';
import { ShortcutIcon } from '../ui/Icons';
import { LegPlate } from '../ui/Plate';
import { Text } from '../ui/Text';
import { Blink, useBlink } from './Blink';

type Props = {
  legs: TripLeg[];
  from: string;
  /** The address of the start, when it is where the rider is. */
  address?: string | null;
  to: string;
  /** On the way: still at the first place, which blinks yellow (navy in the light app), or past it, when the next one blinks red. In grey when where the rider is is a guess. */
  now?: 'here' | 'next' | 'guess';
  /** More to show under a leg. */
  extra?(leg: TripLeg, index: number): ReactNode;
};

/** The journey top to bottom: places as dots on a line, and between them how to get to the next one. */
export function JourneyTimeline({ legs, from, address, to, now, extra }: Props) {
  return (
    <View>
      <Place name={from} blinks={now === 'here' ? 'here' : undefined} />
      {legs.map((leg, i) => {
        const last = i === legs.length - 1;
        return (
          // Not a View: places must be siblings of the legs to sit above their lines.
          <Fragment key={i}>
            <Leg leg={leg} address={i === 0 ? address : null}>{extra?.(leg, i)}</Leg>
            <Place name={last ? to : leg.towards} end={last} blinks={i === 0 && now !== 'here' ? now : undefined} />
          </Fragment>
        );
      })}
    </View>
  );
}

function Place({ name, end, blinks }: { name: string; end?: boolean; blinks?: Props['now'] }) {
  const p = usePalette();
  const on = useBlink(!!blinks);
  const look = blinks === 'next' ? { borderColor: theme.alertDeep, backgroundColor: p.bg } : end && !blinks ? styles.end : { borderColor: p.ink, backgroundColor: p.bg };
  return (
    <View style={styles.place}>
      <View style={styles.rail}>
        <View>
          {blinks === 'here' && !lightApp ? <View style={[styles.glow, { opacity: on ? 1 : 0 }]}><Glow size={DOT} /></View> : null}
          <View style={[styles.dot, look]} />
          {blinks ? <Blink on={on} size={DOT} edge={EDGE} color={blinks === 'here' && lightApp ? p.ink : BLINKS[blinks]} /> : null}
        </View>
      </View>
      <Text style={[styles.name, { color: p.ink }]}>{name}</Text>
    </View>
  );
}

function Leg({ leg, address, children }: { leg: TripLeg; address?: string | null; children: ReactNode }) {
  const p = usePalette();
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
        {address ? <Text style={[styles.soft, { color: p.mute }]}>{address}</Text> : null}
        {walk ? (
          <View style={styles.walk}>
            {leg.gate ? <ShortcutIcon size={17} color={p.mute} /> : null}
            <Text style={[styles.soft, styles.walkText, { color: p.mute }]}>{legLabel(leg)}{leg.gate ? ', by your shortcut' : ''}</Text>
          </View>
        ) : (
          <View accessible accessibilityLabel={`${legLabel(leg)}, ${legStops(leg)}, ${leg.minutes} min`} style={styles.ride}>
            <LegPlate leg={leg} />
            <Text style={[styles.soft, { color: p.mute }]}>{legStops(leg)}, {leg.minutes} min</Text>
          </View>
        )}
        {children}
      </View>
    </View>
  );
}

/** How far a leg's line runs on under the place above and below it. */
const REACH = 13;
const DOT = 16;
const BLINKS = { here: theme.accent, next: theme.alert, guess: theme.light.mute };
const EDGE = 4;
/** Enough for a tall leg: those that do not fit are cut off. */
const WALK_DOTS = 20;

const styles = StyleSheet.create({
  // Above the lines, which run on beneath the dots.
  place: { flexDirection: 'row', alignItems: 'center', gap: 16, minHeight: 26, zIndex: 1 },
  rail: { width: 20, alignItems: 'center' },
  dot: { width: DOT, height: DOT, borderRadius: DOT / 2, borderWidth: EDGE },
  glow: { position: 'absolute', top: 0, left: 0 },
  end: { borderColor: theme.alert, backgroundColor: theme.alert },
  name: { flex: 1, fontSize: 17, fontWeight: '600' },
  leg: { flexDirection: 'row', gap: 16 },
  detail: { flex: 1, gap: 6, paddingTop: 1, paddingBottom: 20 },
  ride: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10, paddingTop: 2 },
  soft: { fontSize: 16 },
  walk: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  walkText: { flexShrink: 1 },
  rideLine: { position: 'absolute', top: -REACH, bottom: -REACH, width: 4 },
  walkLine: { position: 'absolute', top: 0, bottom: 0, gap: 5, overflow: 'hidden' },
  step: { width: 4, height: 4, borderRadius: 2 },
});
