import { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, View, useWindowDimensions } from 'react-native';
import { LINES, theme } from '@transport/shared';
import { burst, STEPS } from '../../lib/confetti';

const COUNT = 70;
const BURST_MS = 2400;
/** Lets the card land first. */
const WAIT_MS = 300;
/** Yellow for what was earned, and the colours of the train lines. */
const COLORS = [theme.accent, ...LINES.map((l) => l.color)];

/** One burst of confetti from the middle of what it is placed in, over whatever is around. Not for Reduce Motion. */
export function Confetti({ wait = WAIT_MS }: { /** Before it bursts, in milliseconds. */ wait?: number }) {
  const { width } = useWindowDimensions();
  const [pieces] = useState(() => burst(COUNT, width - 32, COLORS));
  const [time] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const run = Animated.timing(time, {
      toValue: 1, delay: wait, duration: BURST_MS, easing: Easing.linear, useNativeDriver: true,
    });
    run.start();
    return () => run.stop();
  }, [time, wait]);

  const opacity = time.interpolate({ inputRange: [0, 0.02, 0.7, 1], outputRange: [0, 1, 1, 0] });
  return (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.origin}>
      {pieces.map((p, i) => (
        <Animated.View
          key={i}
          style={[styles.piece, {
            width: p.width, height: p.height, backgroundColor: p.color, opacity,
            transform: [
              { translateX: time.interpolate({ inputRange: STEPS, outputRange: p.x }) },
              { translateY: time.interpolate({ inputRange: STEPS, outputRange: p.y }) },
              { rotate: time.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${p.spin}deg`] }) },
              { rotateX: time.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${p.tumble}deg`] }) },
            ],
          }]}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  origin: { position: 'absolute', left: '50%', top: '50%', width: 0, height: 0 },
  piece: { position: 'absolute', borderRadius: 1.5 },
});
