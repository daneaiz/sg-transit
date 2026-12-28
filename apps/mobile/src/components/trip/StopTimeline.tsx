import { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View, type ScrollViewInstance } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { theme } from '@transport/shared';
import { usePalette } from '../../hooks/usePalette';
import type { TimelineStop } from '../../lib/rideView';
import { Appear, Pop } from '../ui/Appear';
import { FADE, FootFade } from '../ui/FootFade';
import { Glow } from '../ui/Glow';
import { Icon } from '../ui/Icons';
import { Text } from '../ui/Text';

type Props = {
  stops: TimelineStop[];
  /** The line's own. */
  color: string;
  /** On board: the stops reached are lit. */
  riding?: boolean;
  /** The ride earns XP, so its stops light up. */
  earning?: boolean;
  /** Where the rider is comes from the time, not from location: the next stop blinks grey, like the dot on the map. */
  guess?: boolean;
  /** Still at the stop last reached: that one blinks, and the next only once the ride has left it. */
  at?: boolean;
};

/** The current leg's stops, scrolled to where the rider is, fading out above what is under them. */
export function StopTimeline(props: Props) {
  const scroll = useRef<ScrollViewInstance>(null);
  const current = props.stops.findIndex((s) => s.current);
  const y = Math.max(current - 1, 0) * ROW;
  const laidOut = useRef(false);

  useEffect(() => {
    if (laidOut.current) scroll.current?.scrollTo({ y, animated: true });
  }, [y]);

  return (
    <View style={styles.list}>
      <ScrollView
        ref={scroll}
        style={styles.list}
        contentContainerStyle={styles.content}
        onContentSizeChange={() => {
          laidOut.current = true;
          scroll.current?.scrollTo({ y, animated: false });
        }}
      >
        <StopRows {...props} />
      </ScrollView>
      <FootFade />
    </View>
  );
}

/**
 * Reached stops in yellow and ticked, new ones marked. The one the ride is at blinks, its glow too, or on the way the next one. Before the ride, the ones the bus has
 * already left are grey, and the rider's own is filled. Each is ROW high.
 */
export function StopRows({ stops, color, riding = false, earning = true, guess = false, at = false }: Props) {
  const p = usePalette();
  const current = stops.findIndex((s) => s.current);
  const on = useBlink(riding);
  return (
    <>
      {stops.map((s, i) => {
        const reached = riding && (s.passed || s.current);
        const lit = reached && earning;
        const gone = s.passed && !riding;
        const here = riding && at && s.current;
        const next = riding && !at && i === current + 1;
        return (
          <View key={i} style={styles.row}>
            <View style={styles.rail}>
              {i > 0 ? <View style={[styles.above, { backgroundColor: reached ? color : p.line }]} /> : null}
              {i < stops.length - 1 ? <View style={[styles.below, { backgroundColor: riding && s.passed ? color : p.line }]} /> : null}
              <Pop on={lit} by={1.7}>
                {lit ? <View style={[styles.glow, { opacity: here && !on ? 0 : 1 }]}><Glow size={DOT} /></View> : null}
                <View
                  style={[
                    styles.dot,
                    { borderColor: next && !guess ? theme.alertDeep : reached || s.current ? p.ink : gone ? p.line : p.mute, backgroundColor: here ? p.bg : lit ? theme.accent : s.current && !riding ? p.ink : p.bg },
                  ]}
                />
                {here ? <Blink on={on} color={earning ? theme.accent : p.ink} /> : null}
                {next ? <Blink on={on} color={guess ? theme.light.mute : theme.alert} /> : null}
              </Pop>
            </View>
            <Text
              accessibilityLabel={gone ? `${s.name}, before your stop` : undefined}
              style={[styles.name, { color: s.passed ? p.mute : p.ink, fontWeight: s.current ? '700' : '500' }, gone && styles.gone]}
              numberOfLines={1}
            >
              {s.name}
            </Text>
            {lit ? (
              <Appear from={0}><View accessible accessibilityLabel={`Lit, ${s.code}`} style={styles.lit}>
                <Icon name="check" size={18} color={theme.done} />
                <Text style={[styles.label, { color: p.mute }]}>{s.code}</Text>
              </View></Appear>
            ) : s.isNew ? <Text style={[styles.label, { color: p.mute }]}>New</Text> : null}
          </View>
        );
      })}
    </>
  );
}

/** Fills a stop's dot while on. */
const Blink = ({ on, color }: { on: boolean; color: string }) => <View style={[styles.blink, { backgroundColor: color, opacity: on ? 1 : 0 }]} />;

/** On and off at once, over and over, starting on. Stays on with Reduce Motion, or when not active. */
function useBlink(active: boolean): boolean {
  const still = useReducedMotion();
  const [on, setOn] = useState(true);
  useEffect(() => {
    if (still || !active) return;
    const id = setInterval(() => setOn((was) => !was), BLINK_MS);
    return () => {
      clearInterval(id);
      setOn(true);
    };
  }, [still, active]);
  return on;
}

const BLINK_MS = 600;
export const ROW = 38;
const DOT = 15;
const EDGE = 3;

const styles = StyleSheet.create({
  list: { flex: 1 },
  content: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: FADE },
  row: { flexDirection: 'row', alignItems: 'center', gap: 16, height: ROW },
  rail: { width: 16, height: ROW, alignItems: 'center', justifyContent: 'center' },
  above: { position: 'absolute', top: 0, height: ROW / 2, width: 3 },
  below: { position: 'absolute', bottom: 0, height: ROW / 2, width: 3 },
  dot: { width: DOT, height: DOT, borderRadius: DOT / 2, borderWidth: EDGE },
  glow: { position: 'absolute', top: 0, left: 0 },
  blink: {
    position: 'absolute', left: EDGE, top: EDGE, width: DOT - EDGE * 2, height: DOT - EDGE * 2, borderRadius: DOT / 2 - EDGE,
  },
  name: { flex: 1, fontSize: 17 },
  gone: { opacity: 0.65 },
  lit: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  label: { fontSize: 15, fontWeight: '500', fontVariant: ['tabular-nums'] },
});
