import { useEffect, useState } from 'react';
import { Animated, Easing, Image, StyleSheet, View, type ImageSourcePropType } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

/* eslint-disable @typescript-eslint/no-require-imports */
/** Made by scripts/build-welcome.mjs, all the same size, to lie on each other. */
const LAYERS = {
  tail: require('../../../assets/welcome/nyala-tail.png'),
  front: require('../../../assets/welcome/nyala-front.png'),
  whiskersLight: require('../../../assets/welcome/nyala-whiskers-light.png'),
  whiskersDark: require('../../../assets/welcome/nyala-whiskers-dark.png'),
  mouth: require('../../../assets/welcome/nyala-mouth.png'),
  mouthSad: require('../../../assets/welcome/nyala-mouth-sad.png'),
  up: require('../../../assets/welcome/nyala-eyes-up.png'),
  happy: require('../../../assets/welcome/nyala-eyes-happy.png'),
  sad: require('../../../assets/welcome/nyala-eyes-sad.png'),
  back: require('../../../assets/welcome/nyala-back.png'),
  backTail: require('../../../assets/welcome/nyala-back-tail.png'),
} satisfies Record<string, ImageSourcePropType>;
/* eslint-enable @typescript-eslint/no-require-imports */

/** How far below the ground his picture reaches, as a share of its width. */
export const BELOW = 0.05;

type Props = {
  /** How wide he is. */
  size: number;
  /** back: seen from behind. */
  mood: 'up' | 'happy' | 'sad' | 'back';
  /** What he sits on is dark, so his whiskers are white. */
  dark: boolean;
};

/** The rider's cat: his tail sways, and now and then he blinks. With Reduce Motion on he sits still. Decoration, so not read out. */
export function Nyala({ size, mood, dark }: Props) {
  const still = useReducedMotion();
  const [sway] = useState(() => new Animated.Value(0));
  const [lids] = useState(() => new Animated.Value(1));
  useEffect(() => {
    if (still) return;
    const to = (toValue: number) => Animated.timing(sway, { toValue, duration: 1300, easing: Easing.inOut(Easing.quad), useNativeDriver: true });
    const lid = (toValue: number) => Animated.timing(lids, { toValue, duration: 120, easing: Easing.inOut(Easing.quad), useNativeDriver: true });
    const tail = Animated.loop(Animated.sequence([to(1), to(0)]));
    const blink = Animated.loop(Animated.sequence([Animated.delay(3900), lid(0.08), lid(1)]));
    tail.start();
    blink.start();
    return () => {
      tail.stop();
      blink.stop();
      sway.setValue(0);
      lids.setValue(1);
    };
  }, [still, sway, lids]);

  const box = { width: size, height: size * 1.2 };
  const swaying = { transform: [{ rotate: sway.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '-7deg'] }) }] };
  return (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={box}>
      {mood === 'back' ? (
        <>
          <Image source={LAYERS.back} style={[styles.layer, box]} />
          {/* Nearest to us from behind, so over the rest. */}
          <Animated.Image source={LAYERS.backTail} style={[styles.layer, box, styles.backTail, swaying]} />
        </>
      ) : (
        <>
          <Animated.Image source={LAYERS.tail} style={[styles.layer, box, styles.tail, swaying]} />
          <Image source={LAYERS.front} style={[styles.layer, box]} />
          <Image source={dark ? LAYERS.whiskersDark : LAYERS.whiskersLight} style={[styles.layer, box]} />
          <Image source={mood === 'sad' ? LAYERS.mouthSad : LAYERS.mouth} style={[styles.layer, box]} />
          <Animated.Image
            source={LAYERS[mood]}
            style={[styles.layer, box, styles.eyes, mood !== 'happy' && { transform: [{ scaleY: lids }] }]}
          />
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  layer: { position: 'absolute', left: 0, top: 0 },
  // Where each is joined to the rest of him.
  tail: { transformOrigin: '64.6% 92.6%' },
  backTail: { transformOrigin: '50% 89.6%' },
  eyes: { transformOrigin: '43% 42.7%' },
});
