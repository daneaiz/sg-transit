import { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, StyleSheet, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { theme } from '@transport/shared';
import { packWords, type EarnedSticker } from '../../lib/badges';
import { thump, tick, twoPulses } from '../../lib/haptics';
import { MOVE_MS, QUICK_MS, SETTLE } from '../../lib/motion';
import { play } from '../../lib/sounds';
import { Sticker } from '../trip/Sticker';
import { Appear } from '../ui/Appear';
import { Press } from '../ui/Press';
import { Sparkles, type Spark } from '../ui/Sparkles';
import { Text } from '../ui/Text';
import { Confetti } from './Confetti';

/* eslint-disable @typescript-eslint/no-require-imports */
const WHOLE = require('../../../assets/pack/pack.png');
const BODY = require('../../../assets/pack/pack-body.png');
const TOP = require('../../../assets/pack/pack-top.png');
const GLOW = require('../../../assets/pack/glow.png');
/* eslint-enable @typescript-eslint/no-require-imports */

const PACK = { width: 240, height: 330 };
/** Room around the pack in its pictures, for its shadow. */
const ROOM = 40;
/** How far down the pack it tears. */
const TEAR_AT = 42;
const STICKER = 220;

const TEAR_MS = 550;
const PEEK_MS = 700;
/** From the tap until the pack drops away and leaves the sticker. */
const PEEK_STAY_MS = 950;
const GROW_MS = 520;
/** Into its growing, about when the sticker is at its biggest. */
const THUMP_MS = 200;

/** closed: waiting for a tap. torn: open, a sticker peeking out. shown: the sticker alone. leaving: making way for the next. */
type Phase = 'closed' | 'torn' | 'shown' | 'leaving';

type Props = { stickers: EarnedSticker[]; /** They are the rider's already. */ replay: boolean; /** The last sticker was tapped. */ onDone(): void };

/** What a trip earned, in a pack to tear open. Shows its stickers one at a time. With Reduce Motion on, all of it only fades. */
export function StickerPack({ stickers: given, replay, onDone }: Props) {
  // Its own, as it is still drawn for a moment after the last one has gone to its place.
  const [stickers] = useState(given);
  const insets = useSafeAreaInsets();
  const still = useReducedMotion();
  const [phase, setPhase] = useState<Phase>('closed');
  const [index, setIndex] = useState(0);
  const words = packWords(stickers, phase === 'closed' || phase === 'torn' ? null : index, replay);

  useEffect(() => {
    if (phase === 'torn') {
      const id = setTimeout(() => setPhase('shown'), still ? 0 : PEEK_STAY_MS);
      return () => clearTimeout(id);
    }
    if (phase === 'leaving') {
      const id = setTimeout(() => {
        setIndex((i) => i + 1);
        setPhase('shown');
      }, QUICK_MS);
      return () => clearTimeout(id);
    }
    if (phase === 'shown') {
      const id = setTimeout(() => {
        thump();
        play('sticker');
      }, still ? 0 : THUMP_MS);
      return () => clearTimeout(id);
    }
  }, [phase, still]);

  const { title, text } = words;
  useEffect(() => {
    if (phase === 'shown') AccessibilityInfo.announceForAccessibility(`${title}. ${text}`);
  }, [phase, title, text]);

  const tear = () => {
    twoPulses();
    setPhase('torn');
  };
  const next = () => {
    tick();
    if (index === stickers.length - 1) onDone();
    else setPhase('leaving');
  };

  const now = stickers[index];
  const open = phase === 'shown' || phase === 'leaving';
  return (
    <View style={styles.screen}>
      <View pointerEvents="none" style={styles.middle}><PackGlow on={phase === 'closed'} /></View>
      {open ? <View pointerEvents="none" style={styles.middle}><Halo /></View> : null}
      <View pointerEvents="box-none" style={styles.middle}>
        <Prize key={index} sticker={now} phase={phase} packed={index === 0} label={words.label} onPress={next} />
      </View>
      <View pointerEvents={phase === 'closed' ? 'box-none' : 'none'} style={styles.middle}>
        <Pack phase={phase} onPress={tear} />
      </View>
      {phase === 'closed' || still ? null : (
        // From the mouth of the pack, then from behind each later sticker.
        <View pointerEvents="none" style={[styles.middle, index === 0 && styles.mouth]}>
          <Confetti key={index} around wait={index === 0 ? 100 : 0} />
        </View>
      )}
      {/* The words go while the pack is torn, and come back about the sticker. */}
      {phase === 'torn' || phase === 'leaving' ? null : (
        <Appear key={`words ${phase} ${index}`} delay={phase === 'shown' ? 150 : 0} style={[styles.words, { top: insets.top + 52 }]}>
          <Text accessibilityRole="header" style={styles.title}>{title}</Text>
          <Text style={styles.text}>{text}</Text>
        </Appear>
      )}
      {phase === 'torn' || phase === 'leaving' ? null : (
        <Appear key={`hint ${phase} ${index}`} delay={phase === 'shown' ? 400 : 300} style={[styles.hint, { bottom: insets.bottom + 56 }]}>
          <Text style={styles.hintText}>{words.hint}</Text>
        </Appear>
      )}
    </View>
  );
}

/** The pack: swaying a little now and then until it is tapped, then losing its top, then dropping away. */
function Pack({ phase, onPress }: { phase: Phase; onPress(): void }) {
  const still = useReducedMotion();
  const [rise] = useState(() => new Animated.Value(0));
  const [sway] = useState(() => new Animated.Value(0));
  const [torn] = useState(() => new Animated.Value(0));
  const [gone] = useState(() => new Animated.Value(0));
  const closed = phase === 'closed';
  const away = phase === 'shown' || phase === 'leaving';

  useEffect(() => {
    const run = Animated.timing(rise, { toValue: 1, duration: 450, easing: SETTLE, useNativeDriver: true });
    run.start();
    return () => run.stop();
  }, [rise]);
  useEffect(() => {
    if (still) return;
    if (!closed) {
      // It may have been caught mid-sway.
      Animated.timing(sway, { toValue: 0, duration: 80, useNativeDriver: true }).start();
      return;
    }
    const to = (toValue: number) => Animated.timing(sway, { toValue, duration: 85, easing: Easing.inOut(Easing.quad), useNativeDriver: true });
    const run = Animated.loop(Animated.sequence([Animated.delay(1800), to(-3), to(3), to(-2), to(1), to(0)]));
    run.start();
    return () => run.stop();
  }, [closed, still, sway]);
  useEffect(() => {
    if (closed || still) return;
    const run = Animated.timing(torn, { toValue: 1, duration: TEAR_MS, easing: SETTLE, useNativeDriver: true });
    run.start();
    return () => run.stop();
  }, [closed, still, torn]);
  useEffect(() => {
    if (!away) return;
    const run = Animated.timing(gone, {
      toValue: 1, duration: still ? MOVE_MS : 420, easing: Easing.in(Easing.quad), useNativeDriver: true,
    });
    run.start();
    return () => run.stop();
  }, [away, gone, still]);

  const over = (value: Animated.Value, from: number, to: number) => value.interpolate({ inputRange: [0, 1], outputRange: [from, to] });
  const split = !closed && !still;
  return (
    <Animated.View
      style={{
        // Solid as it falls, so that it does not muddle the sticker behind it.
        opacity: Animated.multiply(rise, still ? over(gone, 1, 0) : gone.interpolate({ inputRange: [0, 0.6, 1], outputRange: [1, 1, 0] })),
        transform: [
          { translateY: Animated.add(over(rise, still ? 0 : 60, 0), over(gone, 0, still ? 0 : 620)) },
          { rotate: sway.interpolate({ inputRange: [-3, 3], outputRange: ['-3deg', '3deg'] }) },
        ],
      }}
    >
      <Press sinks sound="tear" disabled={!closed} onPress={onPress} accessibilityRole="button" accessibilityLabel="Open the sticker pack" style={PACK}>
        {/* All three are drawn from the start, so that nothing has to load as it tears. */}
        <Animated.Image source={BODY} accessible={false} style={[styles.picture, { opacity: split ? 1 : 0 }]} />
        <Animated.Image
          source={TOP}
          accessible={false}
          style={[styles.picture, {
            opacity: split ? 1 : 0,
            // It turns about the right end of the tear.
            transformOrigin: [ROOM + PACK.width, ROOM + TEAR_AT, 0],
            transform: [
              { translateX: over(torn, 0, 40) },
              { translateY: over(torn, 0, -84) },
              { rotate: torn.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '24deg'] }) },
            ],
          }]}
        />
        <Animated.Image source={WHOLE} accessible={false} style={[styles.picture, { opacity: split ? 0 : 1 }]} />
      </Press>
    </Animated.View>
  );
}

/** Warm light behind the pack, breathing slowly until it is torn. */
function PackGlow({ on }: { on: boolean }) {
  const still = useReducedMotion();
  const [shown] = useState(() => new Animated.Value(0));
  const [breath] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const run = Animated.timing(shown, { toValue: on ? 1 : 0, duration: on ? 600 : 450, easing: SETTLE, useNativeDriver: true });
    run.start();
    return () => run.stop();
  }, [on, shown]);
  useEffect(() => {
    if (still) return;
    const to = (toValue: number) => Animated.timing(breath, { toValue, duration: 1800, easing: Easing.inOut(Easing.quad), useNativeDriver: true });
    // It goes on breathing as it fades, so that it does not jump.
    const run = Animated.loop(Animated.sequence([to(1), to(0)]));
    run.start();
    return () => run.stop();
  }, [breath, still]);
  const opacity = still ? 0.85 : breath.interpolate({ inputRange: [0, 1], outputRange: [0.7, 1] });
  const scale = still ? 1 : breath.interpolate({ inputRange: [0, 1], outputRange: [0.9, 1.04] });
  return <Animated.Image source={GLOW} accessible={false} style={[styles.glow, { opacity: Animated.multiply(shown, opacity), transform: [{ scale }] }]} />;
}

/** One sticker. The first comes up out of the pack, and any after it from below. */
function Prize({ sticker, phase, packed, label, onPress }: {
  sticker: EarnedSticker; phase: Phase; packed: boolean; label: string; onPress(): void;
}) {
  const still = useReducedMotion();
  // Peeking out of the pack, grown to its full size, and leaving.
  const [peek] = useState(() => new Animated.Value(0));
  const [grown] = useState(() => new Animated.Value(0));
  const [left] = useState(() => new Animated.Value(0));
  const torn = phase !== 'closed';
  const open = phase === 'shown' || phase === 'leaving';
  const leaving = phase === 'leaving';

  useEffect(() => {
    if (!torn || !packed) return;
    const run = Animated.timing(peek, { toValue: 1, duration: PEEK_MS, easing: SETTLE, useNativeDriver: true });
    run.start();
    return () => run.stop();
  }, [torn, packed, peek]);
  useEffect(() => {
    if (!open) return;
    const run = Animated.timing(grown, {
      toValue: 1, duration: still ? MOVE_MS : GROW_MS, easing: still ? SETTLE : Easing.out(Easing.back(1.7)), useNativeDriver: true,
    });
    run.start();
    return () => run.stop();
  }, [open, grown, still]);
  useEffect(() => {
    if (!leaving) return;
    const run = Animated.timing(left, { toValue: 1, duration: QUICK_MS, easing: Easing.in(Easing.quad), useNativeDriver: true });
    run.start();
    return () => run.stop();
  }, [leaving, left]);

  // How far from the middle it waits: behind the pack, or below.
  const start = packed ? -10 : 70;
  const lift = peek.interpolate({ inputRange: [0, 1], outputRange: [0, -120] });
  // Undoes the lift as it grows.
  const settle = Animated.multiply(lift, grown.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }));
  const moves = still ? [] : [
    { translateY: Animated.add(Animated.add(settle, grown.interpolate({ inputRange: [0, 1], outputRange: [start, 0] })), left.interpolate({ inputRange: [0, 1], outputRange: [0, -70] })) },
    { scale: Animated.multiply(grown.interpolate({ inputRange: [0, 1], outputRange: [packed ? 0.77 : 0.5, 1] }), left.interpolate({ inputRange: [0, 1], outputRange: [1, 0.6] })) },
    { rotate: '-4deg' },
  ];
  const stay = left.interpolate({ inputRange: [0, 1], outputRange: [1, 0] });
  // Behind the pack it needs no fading in, but it must not show before the pack has come up.
  const come = packed && !still ? (torn ? 1 : 0) : grown.interpolate({ inputRange: [0, 0.6, 1], outputRange: [0, 1, 1], extrapolate: 'clamp' });
  return (
    <Animated.View
      accessibilityElementsHidden={!open}
      importantForAccessibility={open ? 'auto' : 'no-hide-descendants'}
      style={{ opacity: Animated.multiply(stay, come), transform: moves }}
    >
      <Press sinks disabled={phase !== 'shown'} onPress={onPress} accessibilityRole="button" accessibilityLabel={label}>
        <Sticker id={sticker.badge.id} level={sticker.level} size={STICKER} />
      </Press>
    </Animated.View>
  );
}

const RINGS = [{ radius: 185, opacity: 0.08 }, { radius: 155, opacity: 0.1 }, { radius: 125, opacity: 0.14 }];

const PALE = theme.accentPale;
const SPARKS: Spark[] = [
  { x: -115, y: -90, size: 34, color: '#ffffff', turn: 0 },
  { x: 119, y: -118, size: 26, color: PALE, turn: 0.3 },
  { x: 135, y: 42, size: 36, color: '#ffffff', turn: 0.55 },
  { x: -129, y: 46, size: 22, color: PALE, turn: 0.75 },
  { x: -75, y: 130, size: 26, color: '#ffffff', turn: 0.4 },
  { x: 73, y: 138, size: 18, color: PALE, turn: 0.15 },
  { x: 1, y: -140, size: 18, color: '#ffffff', turn: 0.65 },
];

/** Soft rings of light behind the sticker, and stars twinkling around it. */
function Halo() {
  const still = useReducedMotion();
  const [at] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const run = Animated.timing(at, { toValue: 1, duration: 500, easing: SETTLE, useNativeDriver: true });
    run.start();
    return () => run.stop();
  }, [at]);
  const scale = at.interpolate({ inputRange: [0, 1], outputRange: [still ? 1 : 0.6, 1] });
  return (
    <Animated.View style={[styles.halo, { opacity: at, transform: [{ scale }] }]}>
      {RINGS.map(({ radius, opacity }) => (
        <View
          key={radius}
          style={{
            position: 'absolute', left: -radius, top: -radius, width: radius * 2, height: radius * 2, borderRadius: radius,
            backgroundColor: theme.accent, opacity,
          }}
        />
      ))}
      <Sparkles sparks={SPARKS} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, overflow: 'hidden', backgroundColor: theme.onAccent },
  middle: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  mouth: { transform: [{ translateY: TEAR_AT - PACK.height / 2 }] },
  picture: { position: 'absolute', left: -ROOM, top: -ROOM, width: PACK.width + ROOM * 2, height: PACK.height + ROOM * 2 + 10 },
  glow: { width: 760, height: 760 },
  halo: { width: 0, height: 0 },
  words: { position: 'absolute', left: 24, right: 24, gap: 6 },
  title: { color: '#ffffff', fontSize: 32, lineHeight: 38, fontWeight: '700', textAlign: 'center' },
  text: { color: theme.dark.mute, fontSize: 17, lineHeight: 23, textAlign: 'center' },
  hint: { position: 'absolute', left: 24, right: 24 },
  hintText: { color: '#ffffff', fontSize: 19, lineHeight: 25, fontWeight: '600', textAlign: 'center' },
});
