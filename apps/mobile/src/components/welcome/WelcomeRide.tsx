import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Image, StyleSheet, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { theme } from '@transport/shared';
import { useEmoji } from '../../hooks/useEmoji';
import { thump, tick } from '../../lib/haptics';
import { hush, play } from '../../lib/sounds';
import { RIDE, STOP_MS } from '../../lib/welcome';
import { Appear } from '../ui/Appear';
import { Emoji } from '../ui/Emoji';
import { Nyala } from './Nyala';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const TOWN = require('../../../assets/welcome/town.png');

/** From the tap to the first stop. */
const SET_OFF_MS = 250;
const TROT_MS = 840;
const WIDE = 6;

/** The way so far, as the place on the line it has reached. */
const ALONG = [...RIDE.pieces.map((s) => s.from), 1];
const COUNT = RIDE.stops.length;

/**
 * A bus ride through town. Once `going`, it lights a stop at a time, telling `onLit` how many so far. With Reduce Motion
 * on, all of them light at once and nothing travels.
 */
export function WelcomeRide({ going, lit, onLit }: { going: boolean; lit: number; onLit(count: number): void }) {
  const still = useReducedMotion();
  const [at] = useState(() => new Animated.Value(0));
  const told = useRef(onLit);
  useEffect(() => {
    told.current = onLit;
  });

  useEffect(() => {
    if (!going) return;
    if (still) {
      at.setValue(1);
      play('sticker');
      told.current(COUNT);
      return;
    }
    const timers = RIDE.stops.map((stop, i) => setTimeout(() => {
      // One sound with all the bells in it, so they keep time.
      if (i === 0) play('stops');
      if (i === COUNT - 1) thump();
      else tick();
      told.current(i + 1);
      Animated.timing(at, { toValue: stop.at, duration: STOP_MS - 10, easing: Easing.linear, useNativeDriver: true }).start();
    }, SET_OFF_MS + i * STOP_MS));
    return () => {
      timers.forEach(clearTimeout);
      hush('stops');
    };
  }, [going, still, at]);

  const end = lit === COUNT;
  return (
    <View accessible accessibilityRole="image" accessibilityLabel="Bus 51 through town, its stops lighting up as it passes" style={StyleSheet.absoluteFill}>
      <Image source={TOWN} style={styles.town} />
      {lit > 0 ? <Line at={at} /> : null}
      {RIDE.stops.slice(0, lit).map((s, i) => (
        <Appear key={i} from={0} style={[styles.point, { left: s.x, top: s.y }]}>
          <View style={styles.glow} />
          <View style={styles.dot} />
        </Appear>
      ))}
      {/* A new one where the ride ends, as it did not travel there. */}
      <Appear key={still && end ? 'there' : 'here'} from={0} style={StyleSheet.absoluteFill}>
        <Rider at={at} trotting={going && !end && !still} there={end && !still} />
      </Appear>
    </View>
  );
}

/** The line behind the rider, lit as far as they have come. */
function Line({ at }: { at: Animated.Value }) {
  return RIDE.pieces.map(({ x, y, length, turn, from, to }, i) => (
    <View key={i} style={[styles.point, { left: x, top: y }]}>
      <Animated.View style={[styles.joint, { opacity: at.interpolate({ inputRange: [from, from + 0.0001], outputRange: [0, 1], extrapolate: 'clamp' }) }]} />
      <Animated.View
        style={[styles.piece, {
          width: length,
          transform: [{ rotate: `${turn}rad` }, { scaleX: at.interpolate({ inputRange: [from, to], outputRange: [0, 1], extrapolate: 'clamp' }) }],
        }]}
      />
    </View>
  ));
}

/** You, on a red pin, and Nyala trotting beside you. He hops once `there`. */
function Rider({ at, trotting, there }: { at: Animated.Value; trotting: boolean; there: boolean }) {
  const emoji = useEmoji();
  const [step] = useState(() => new Animated.Value(0));
  /** How much of the trot shows, so that he settles rather than stops short. */
  const [much] = useState(() => new Animated.Value(0));
  const [hop] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (!trotting) return;
    const run = Animated.loop(Animated.timing(step, { toValue: 1, duration: TROT_MS, easing: Easing.linear, useNativeDriver: true }));
    run.start();
    Animated.timing(much, { toValue: 1, duration: 200, useNativeDriver: true }).start();
    return () => {
      Animated.timing(much, { toValue: 0, duration: 200, useNativeDriver: true }).start(() => run.stop());
    };
  }, [trotting, step, much]);
  useEffect(() => {
    if (!there) return;
    const run = Animated.timing(hop, { toValue: 1, duration: 700, delay: STOP_MS, easing: Easing.out(Easing.quad), useNativeDriver: true });
    run.start();
    return () => run.stop();
  }, [there, hop]);

  const quarters = [0, 0.25, 0.5, 0.75, 1];
  const up = step.interpolate({ inputRange: quarters, outputRange: [0, -5, 0, -5, 0] });
  const lean = Animated.multiply(much, step.interpolate({ inputRange: quarters, outputRange: [-3, 0, 3, 0, -3] }));
  const leap = (outputRange: number[]) => hop.interpolate({ inputRange: [0, 0.2, 0.5, 0.8, 1], outputRange });
  return (
    <Animated.View
      style={[styles.point, {
        transform: [
          { translateX: at.interpolate({ inputRange: ALONG, outputRange: RIDE.line.map(([x]) => x) }) },
          { translateY: at.interpolate({ inputRange: ALONG, outputRange: RIDE.line.map(([, y]) => y) }) },
        ],
      }]}
    >
      <Animated.View
        style={[styles.cat, {
          transform: [
            { translateY: Animated.add(Animated.multiply(much, up), leap([0, 0, -14, 0, 0])) },
            { rotate: lean.interpolate({ inputRange: [-3, 3], outputRange: ['-3deg', '3deg'] }) },
            { scaleX: leap([1, 1.1, 1, 1.06, 1]) },
            { scaleY: leap([1, 0.88, 1, 0.92, 1]) },
          ],
        }]}
      >
        <Nyala size={42} mood="happy" dark />
      </Animated.View>
      <View style={styles.stalk} />
      <View style={styles.you}><Emoji emoji={emoji} size={44} /></View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  /** The size and place given in scripts/build-welcome.mjs. */
  town: { position: 'absolute', left: -100, top: 65, width: 590, height: 460 },
  point: { position: 'absolute', left: 0, top: 0, width: 0, height: 0 },
  joint: { position: 'absolute', left: -WIDE / 2, top: -WIDE / 2, width: WIDE, height: WIDE, borderRadius: WIDE / 2, backgroundColor: theme.accent },
  piece: { position: 'absolute', left: 0, top: -WIDE / 2, height: WIDE, backgroundColor: theme.accent, transformOrigin: '0% 50%' },
  glow: { position: 'absolute', left: -17, top: -17, width: 34, height: 34, borderRadius: 17, backgroundColor: theme.accent, opacity: 0.24 },
  dot: {
    position: 'absolute', left: -9, top: -9, width: 18, height: 18, borderRadius: 9, borderWidth: 2.5,
    borderColor: theme.accentPale, backgroundColor: theme.accent,
  },
  cat: { position: 'absolute', left: 17, top: -51, transformOrigin: '50% 100%' },
  stalk: { position: 'absolute', left: -2, top: -16, width: 4, height: 10, backgroundColor: theme.alert },
  you: {
    position: 'absolute', left: -26, top: -66, width: 52, height: 52, borderRadius: 26, borderWidth: 4, borderColor: theme.alert,
    backgroundColor: '#ffffff', alignItems: 'center', justifyContent: 'center',
  },
});
