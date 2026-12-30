import { useEffect, useState } from 'react';
import { Animated, Easing, Image, PixelRatio, StyleSheet, View, type ImageSourcePropType } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

/* eslint-disable @typescript-eslint/no-require-imports */
/** Made by scripts/build-welcome.mjs, all the same size, to lie on each other. */
const LAYERS = {
  happy: require('../../../assets/welcome/nyala-happy.png'),
  up: require('../../../assets/welcome/nyala-up.png'),
  sad: require('../../../assets/welcome/nyala-sad.png'),
  back: require('../../../assets/welcome/nyala-back.png'),
  tail: require('../../../assets/welcome/nyala-tail.png'),
  whiskersLight: require('../../../assets/welcome/nyala-whiskers-light.png'),
  whiskersDark: require('../../../assets/welcome/nyala-whiskers-dark.png'),
  lidsUp: require('../../../assets/welcome/nyala-lids-up.png'),
  lidsSad: require('../../../assets/welcome/nyala-lids-sad.png'),
} satisfies Record<string, ImageSourcePropType>;
/* eslint-enable @typescript-eslint/no-require-imports */

/** How many pixels he is drawn with. */
const WIDE = 25;
const TALL = 21;
/** The outline under his paws goes below the ground: one pixel, as a share of his width. */
export const BELOW = 1 / WIDE;
/** The middle of his body, as a share of his width. The tail takes the rest. */
export const MIDDLE = 10.5 / WIDE;

type Props = {
  /** How wide he is. */
  size: number;
  /** back: seen from behind. */
  mood: 'up' | 'happy' | 'sad' | 'back';
  /** What he sits on is dark, so his whiskers are cream. */
  dark: boolean;
};

/**
 * The rider's cat, in 8 bits: his tail flicks a pixel over, and now and then he blinks. Both jump, as pixels do.
 * With Reduce Motion on he sits still. Decoration, so not read out.
 */
export function Nyala({ size, mood, dark }: Props) {
  const still = useReducedMotion();
  const [flick] = useState(() => new Animated.Value(0));
  const [blink] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (still) return;
    const round = (value: Animated.Value, duration: number) =>
      Animated.loop(Animated.timing(value, { toValue: 1, duration, easing: Easing.linear, useNativeDriver: true }));
    const both = [round(flick, 1600), round(blink, 4200)];
    both.forEach((run) => run.start());
    return () => {
      both.forEach((run) => run.stop());
      flick.setValue(0);
      blink.setValue(0);
    };
  }, [still, flick, blink]);

  // Whole dots of the screen to each of his pixels, so that they are all alike.
  const pixel = PixelRatio.roundToNearestPixel(size / WIDE);
  const box = { width: pixel * WIDE, height: pixel * TALL };
  const lids = mood === 'up' ? LAYERS.lidsUp : mood === 'sad' ? LAYERS.lidsSad : null;
  const over = flick.interpolate({ inputRange: [0, 0.499, 0.5, 1], outputRange: [0, 0, pixel, pixel] });
  const shut = blink.interpolate({ inputRange: [0, 0.959, 0.96, 1], outputRange: [0, 0, 1, 1] });
  return (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={box}>
      <Image source={LAYERS[mood]} style={[styles.layer, box]} />
      {/* From behind he is drawn a pixel lower, without paws. */}
      <Animated.Image source={LAYERS.tail} style={[styles.layer, box, mood === 'back' && { top: pixel }, { transform: [{ translateX: over }] }]} />
      {mood === 'back' ? null : <Image source={dark ? LAYERS.whiskersDark : LAYERS.whiskersLight} style={[styles.layer, box]} />}
      {lids ? <Animated.Image source={lids} style={[styles.layer, box, { opacity: shut }]} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({ layer: { position: 'absolute', left: 0, top: 0 } });
