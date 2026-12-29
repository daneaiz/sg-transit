import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { usePalette } from '../../hooks/usePalette';
import { twoPulses } from '../../lib/haptics';
import { play } from '../../lib/sounds';
import { Press } from '../ui/Press';
import { Text } from '../ui/Text';

const MOVE_MS = 320;
const EASE = Easing.bezier(0.2, 0.8, 0.2, 1);

type Props = {
  label: string;
  ready: boolean;
  /** Shown under the button until it is ready. */
  hint: string | null;
  onPress(): void;
};

/**
 * "I've boarded". Grey until the bus moves; then the hint below folds away, letting the button slide down as it
 * lights up, with two pulses. Mount it afresh for each leg.
 */
export function BoardButton({ label, ready, hint, onPress }: Props) {
  const p = usePalette();
  const [hintHeight, setHintHeight] = useState(0);
  const still = useReducedMotion();
  const [lit] = useState(() => new Animated.Value(ready ? 1 : 0));
  const [open] = useState(() => new Animated.Value(hint ? 1 : 0));
  const wasReady = useRef(ready);
  // The words stay while they fade.
  const [words, setWords] = useState(hint);
  if (hint && hint !== words) setWords(hint);

  useEffect(() => {
    Animated.timing(lit, { toValue: ready ? 1 : 0, duration: MOVE_MS, easing: EASE, useNativeDriver: false }).start();
    if (ready && !wasReady.current) {
      twoPulses();
      play('ready');
    }
    wasReady.current = ready;
  }, [ready, lit]);
  const shown = hint !== null;
  useEffect(() => {
    // Its height moves what is around it, which the native driver cannot do.
    Animated.timing(open, { toValue: shown ? 1 : 0, duration: still ? 0 : MOVE_MS, easing: EASE, useNativeDriver: false }).start();
  }, [shown, open, still]);

  const fill = lit.interpolate({ inputRange: [0, 1], outputRange: [p.line, p.button] });
  const grey = lit.interpolate({ inputRange: [0, 1], outputRange: [1, 0] });
  const height = open.interpolate({ inputRange: [0, 1], outputRange: [0, hintHeight] });

  return (
    <View>
      <Press
        sinks
        sound="board"
        onPress={onPress}
        disabled={!ready}
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ disabled: !ready }}
      >
        <Animated.View style={[styles.button, { backgroundColor: fill }]}>
          <Animated.View style={{ opacity: grey }}><Text style={[styles.label, { color: p.mute }]}>{label}</Text></Animated.View>
          <Animated.View style={[styles.over, { opacity: lit }]}><Text style={[styles.label, { color: p.onButton }]}>{label}</Text></Animated.View>
        </Animated.View>
      </Press>
      <Animated.View style={[styles.fold, { height, opacity: open }]} accessibilityElementsHidden={!shown} importantForAccessibility={shown ? 'auto' : 'no-hide-descendants'}>
        <View onLayout={(e) => setHintHeight(e.nativeEvent.layout.height)} style={styles.hint}>
          <Text style={[styles.hintText, { color: p.mute }]}>{words}</Text>
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  button: { minHeight: 56, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 18, borderRadius: 999 },
  over: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 18 },
  label: { fontSize: 19, fontWeight: '600', textAlign: 'center' },
  fold: { overflow: 'hidden' },
  // Out of the flow, so its own height is known however far it is folded.
  hint: { position: 'absolute', left: 0, right: 0, top: 0, paddingTop: 8 },
  hintText: { textAlign: 'center', fontSize: 15, lineHeight: 20 },
});
