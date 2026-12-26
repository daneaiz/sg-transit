import { useEffect, useState } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { usePalette } from '../../hooks/usePalette';
import { MOVE_MS, SETTLE } from '../../lib/motion';
import { Fold } from '../ui/Fold';
import { BookmarkIcon, Icon } from '../ui/Icons';
import { Press } from '../ui/Press';
import { Text } from '../ui/Text';

const STEPS = [
  { title: 'Open a stop', text: 'Find one in Explore.' },
  { title: 'Tap “Ride this bus”', text: 'Only a peek. The ride doesn’t start yet.' },
  { title: 'Tap the bookmark', text: 'It’s at the top, beside the bus number.', bookmark: true },
];

/** How to save a bus, step by step. */
export function BusSteps() {
  const p = usePalette();
  return (
    <View style={styles.steps}>
      {STEPS.map(({ title, text, bookmark }, i) => (
        <View key={title} accessible accessibilityLabel={`Step ${i + 1}: ${title}. ${text}`} style={styles.step}>
          <View style={[styles.number, { borderColor: p.ink }]}>
            <Text style={[styles.digit, { color: p.ink }]}>{i + 1}</Text>
          </View>
          <View style={styles.words}>
            <View style={styles.line}>
              <Text style={[styles.title, { color: p.ink }]}>{title}</Text>
              {bookmark ? <BookmarkIcon size={18} color={p.ink} /> : null}
            </View>
            <Text style={[styles.text, { color: p.mute }]}>{text}</Text>
          </View>
        </View>
      ))}
    </View>
  );
}

/** A row that opens the steps below it. */
export function HowToSaveBus() {
  const p = usePalette();
  const still = useReducedMotion();
  const [open, setOpen] = useState(false);
  const [turn] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const run = Animated.timing(turn, { toValue: open ? 1 : 0, duration: still ? 0 : MOVE_MS, easing: SETTLE, useNativeDriver: true });
    run.start();
    return () => run.stop();
  }, [open, still, turn]);
  const rotate = turn.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '180deg'] });
  return (
    <View style={styles.how}>
      <Press onPress={() => setOpen(!open)} accessibilityRole="button" accessibilityState={{ expanded: open }} style={styles.row}>
        <Text style={[styles.title, { color: p.ink }]}>How to save a bus</Text>
        <Animated.View style={{ transform: [{ rotate }] }}><Icon name="chevron-down" size={20} color={p.mute} /></Animated.View>
      </Press>
      <Fold>{open ? <BusSteps /> : null}</Fold>
    </View>
  );
}

const styles = StyleSheet.create({
  steps: { alignSelf: 'stretch' },
  step: { flexDirection: 'row', gap: 14, paddingVertical: 9 },
  number: { width: 28, height: 28, borderWidth: 2, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  digit: { fontSize: 15, lineHeight: 18, fontWeight: '700' },
  words: { flex: 1 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 28 },
  title: { fontSize: 17, fontWeight: '600' },
  text: { fontSize: 15 },
  how: { marginTop: 10 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 52 },
});
