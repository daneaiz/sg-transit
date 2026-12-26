import { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View, type ScrollViewInstance } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { theme } from '@transport/shared';
import { usePalette } from '../../hooks/usePalette';
import type { TimelineStop } from '../../lib/rideView';
import { Appear, Pop } from '../ui/Appear';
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
};

/** The current leg's stops: reached ones in yellow and ticked, new ones marked, scrolled to where the rider is. */
export function StopTimeline({ stops, color, riding = false, earning = true, guess = false }: Props) {
  const p = usePalette();
  const scroll = useRef<ScrollViewInstance>(null);
  const rows = useRef<number[]>([]);
  const current = stops.findIndex((s) => s.current);

  useEffect(() => {
    const y = rows.current[current];
    if (y !== undefined) scroll.current?.scrollTo({ y: Math.max(y - ROW, 0), animated: true });
  }, [current]);

  return (
    <ScrollView ref={scroll} style={styles.list} contentContainerStyle={styles.content}>
      {stops.map((s, i) => {
        const reached = riding && (s.passed || s.current);
        const lit = reached && earning;
        return (
          <View
            key={i}
            style={styles.row}
            onLayout={(e) => {
              rows.current[i] = e.nativeEvent.layout.y;
              if (i === current) scroll.current?.scrollTo({ y: Math.max(e.nativeEvent.layout.y - ROW, 0) });
            }}
          >
            <View style={styles.rail}>
              {i > 0 ? <View style={[styles.above, { backgroundColor: reached ? color : p.line }]} /> : null}
              {i < stops.length - 1 ? <View style={[styles.below, { backgroundColor: riding && s.passed ? color : p.line }]} /> : null}
              <Pop on={lit} by={1.7}>
                {lit ? <Glow size={DOT} /> : null}
                <View
                  style={[
                    styles.dot,
                    { borderColor: reached || s.current ? p.ink : p.mute, backgroundColor: lit ? theme.accent : p.bg },
                  ]}
                />
                {riding && i === current + 1 ? <Blink color={guess ? theme.light.mute : theme.alert} /> : null}
              </Pop>
            </View>
            <Text
              style={[styles.name, { color: s.passed ? p.mute : p.ink, fontWeight: s.current ? '700' : '500' }]}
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
    </ScrollView>
  );
}

/** Fills the next stop's dot, on and off at once. Steady with Reduce Motion. */
function Blink({ color }: { color: string }) {
  const still = useReducedMotion();
  const [on, setOn] = useState(true);
  useEffect(() => {
    if (still) return;
    const id = setInterval(() => setOn((was) => !was), BLINK_MS);
    return () => clearInterval(id);
  }, [still]);
  return <View style={[styles.blink, { backgroundColor: color, opacity: on || still ? 1 : 0 }]} />;
}

const BLINK_MS = 600;
const ROW = 38;
const DOT = 15;
const EDGE = 3;

const styles = StyleSheet.create({
  list: { flex: 1 },
  content: { paddingHorizontal: 20, paddingVertical: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 16, height: ROW },
  rail: { width: 16, height: ROW, alignItems: 'center', justifyContent: 'center' },
  above: { position: 'absolute', top: 0, height: ROW / 2, width: 3 },
  below: { position: 'absolute', bottom: 0, height: ROW / 2, width: 3 },
  dot: { width: DOT, height: DOT, borderRadius: DOT / 2, borderWidth: EDGE },
  blink: {
    position: 'absolute', left: EDGE, top: EDGE, width: DOT - EDGE * 2, height: DOT - EDGE * 2, borderRadius: DOT / 2 - EDGE,
  },
  name: { flex: 1, fontSize: 17 },
  lit: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  label: { fontSize: 15, fontWeight: '500', fontVariant: ['tabular-nums'] },
});
