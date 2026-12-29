import { useEffect, useState } from 'react';
import { Animated, Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { SETTLE } from '../../lib/motion';
import { play, type Sound } from '../../lib/sounds';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

type Props = Omit<PressableProps, 'style'> & {
  style?: StyleProp<ViewStyle>;
  /** Sinks a little under the finger, for buttons and cards. Otherwise it only dims, for rows and words. */
  sinks?: boolean;
  /** What a tap sounds like. Null for none. */
  sound?: Sound | null;
};

/** Anything to tap: answers the finger at once, and lets go softly. */
export function Press({ style, sinks, sound = 'tap', onPress, onPressIn, onPressOut, ...rest }: Props) {
  const still = useReducedMotion();
  const [down] = useState(() => new Animated.Value(0));
  const { disabled } = rest;
  useEffect(() => {
    if (disabled) down.setValue(0);
  }, [disabled, down]);
  const go = (toValue: number) =>
    Animated.timing(down, { toValue, duration: toValue ? 90 : 220, easing: SETTLE, useNativeDriver: true }).start();
  const opacity = down.interpolate({ inputRange: [0, 1], outputRange: [1, sinks ? 0.88 : 0.5] });
  const scale = down.interpolate({ inputRange: [0, 1], outputRange: [1, sinks && !still ? 0.97 : 1] });
  return (
    <AnimatedPressable
      // Long enough that starting to scroll does not flash the row under the finger.
      unstable_pressDelay={sinks ? 0 : 50}
      {...rest}
      onPress={onPress && ((e) => {
        if (sound) play(sound);
        onPress(e);
      })}
      onPressIn={(e) => {
        go(1);
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        go(0);
        onPressOut?.(e);
      }}
      style={[style, { opacity, transform: [{ scale }] }]}
    />
  );
}
