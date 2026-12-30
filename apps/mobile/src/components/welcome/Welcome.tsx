import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Animated, Easing, Image, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { stops, theme } from '@transport/shared';
import { useEmoji } from '../../hooks/useEmoji';
import { useTripLocation } from '../../hooks/useTripLocation';
import { MOVE_MS, SETTLE } from '../../lib/motion';
import { ART, RIDE, artScale, type WelcomeStep } from '../../lib/welcome';
import { Appear, Reveal } from '../ui/Appear';
import { Emoji } from '../ui/Emoji';
import { Press } from '../ui/Press';
import { Stage } from '../ui/Stage';
import { Text } from '../ui/Text';
import { BELOW, Nyala } from './Nyala';
import { WelcomeRide } from './WelcomeRide';

/* eslint-disable @typescript-eslint/no-require-imports */
const DARK = require('../../../assets/welcome/island-dark.png');
const LIT = require('../../../assets/welcome/island-lit.jpg');
/* eslint-enable @typescript-eslint/no-require-imports */

const d = theme.dark;
/** Night. The lit island is drawn on it too. */
const GROUND = '#0b1524';

/** Text grows with the phone's own size up to here, as each page has to fit without scrolling. */
const MOST = 1.3;
const BUTTON = 56;
/** Above the words, and between them and the button. */
const GAP = 24;

/** How much room there is, the same for every page, so that nothing jumps from one to the next. */
function useRoom() {
  const { width, height, fontScale } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const foot = Math.max(insets.bottom + 6, 20);
  const words = (width < 375 ? 190 : 165) * Math.min(Math.max(fontScale, 1), MOST);
  const art = height - foot - BUTTON - GAP - words - GAP;
  const scale = artScale(width, art, insets.top);
  return { width, art, foot, top: insets.top, scale, cat: 100 * Math.min(Math.max(scale.art, 0.75), 1.1) };
}
type Room = ReturnType<typeof useRoom>;

/**
 * What the game is, told once to someone new: an island of dark stops, a ride that lights a few, and the rest of them.
 * Ends by saying why the app needs the phone's location, just before the phone asks.
 */
export function Welcome({ onDone }: { onDone(): void }) {
  const room = useRoom();
  const [step, setStep] = useState<WelcomeStep>('dark');
  const { request } = useTripLocation(false);
  const asking = useRef(false);

  const page = (shown: WelcomeStep) => {
    switch (shown) {
      case 'dark':
        return (
          <Page
            room={room}
            art={<><Island room={room} lit={false} /><Sitting room={room} mood="back" /></>}
            title={`${stops.length.toLocaleString('en-SG')} bus stops.\nNot one of them lit.`}
            text="That’s where you come in."
            button="On it"
            onPress={() => setStep('ride')}
          />
        );
      case 'ride':
        return <RidePage room={room} onNext={() => setStep('lit')} />;
      case 'lit':
        return (
          <Page
            room={room}
            art={<><Island room={room} lit /><Sitting room={room} mood="happy" /></>}
            title={'Light up the\nwhole island.'}
            text="One ride at a time. Nyala the cat will keep you company."
            button="I’m in"
            onPress={() => setStep('ask')}
          />
        );
      case 'ask':
        return (
          <Page
            room={room}
            bare
            art={<Drawn room={room}><You /></Drawn>}
            title="Light stops as you pass"
            text="For that, the app needs to know where you are. Only while it’s open."
            small="Leave Precise on, or some stops get missed."
            button="Continue"
            onPress={() => {
              if (asking.current) return;
              asking.current = true;
              // The phone asks only once: with an answer already given, this goes straight on.
              void request().then(onDone);
            }}
          />
        );
    }
  };

  return (
    <View style={styles.screen}>
      <Stage id={step} move={() => 'fade'} render={page} />
      {/* Not on the last page: whether to share a location is for the phone to ask. */}
      <Reveal from={0} pointerEvents="box-none" style={[styles.skipPlace, { top: room.top + 4 }]}>{step === 'ask' ? null : (
        <Press onPress={() => setStep('ask')} accessibilityRole="button" accessibilityLabel="Skip the story" style={styles.skip}>
          <Text maxFontSizeMultiplier={MOST} style={styles.skipText}>Skip</Text>
        </Press>
      )}</Reveal>
    </View>
  );
}

function RidePage({ room, onNext }: { room: Room; onNext(): void }) {
  const [going, setGoing] = useState(false);
  const [lit, setLit] = useState(0);
  const all = lit === RIDE.stops.length;
  return (
    <Page
      room={room}
      art={<Drawn room={room}><WelcomeRide going={going} lit={lit} onLit={setLit} /></Drawn>}
      title={going ? null : 'Ride past a stop\nand you light it up.'}
      text={going ? null : 'Any bus. Any train. Even the one you take to work.'}
      button={going ? null : 'Take a ride'}
      onPress={() => setGoing(true)}
    >
      {going ? (
        <Appear style={[styles.words, { top: room.art + GAP }]}>
          <Text accessibilityRole="header" maxFontSizeMultiplier={MOST} style={[styles.title, styles.count]}>
            <Text style={styles.yellow}>{lit}</Text> {lit === 1 ? 'stop' : 'stops'} lit
          </Text>
          <Reveal>{all ? (
            <Text maxFontSizeMultiplier={MOST} style={styles.text}>That’s the whole game. You were going to take the bus anyway.</Text>
          ) : null}</Reveal>
        </Appear>
      ) : null}
      <Said words={all ? `${lit} stops lit. That’s the whole game. You were going to take the bus anyway.` : null} />
      <Reveal style={[styles.buttonPlace, { bottom: room.foot }]}>{all ? <DarkButton label="What about the rest?" onPress={onNext} /> : null}</Reveal>
    </Page>
  );
}

/** A picture, words below it and one way on. Words and button given as null fade out, making way for `children`. */
function Page({ room, art, bare, title, text, small, button, onPress, children }: {
  room: Room; art: ReactNode; /** Without the ledge. */ bare?: boolean;
  title: string | null; text: string | null; small?: string; button: string | null; onPress(): void; children?: ReactNode;
}) {
  return (
    <View style={styles.page}>
      <View style={[styles.art, { height: room.art }, !bare && styles.ledge]}>{art}</View>
      <Said words={title && text ? `${title}. ${text} ${small ?? ''}` : null} />
      <Reveal from={0} style={[styles.words, { top: room.art + GAP }]}>{title ? (
        <>
          <Text accessibilityRole="header" maxFontSizeMultiplier={MOST} style={styles.title}>{title}</Text>
          <Text maxFontSizeMultiplier={MOST} style={styles.text}>{text}</Text>
          {small ? <Text maxFontSizeMultiplier={MOST} style={styles.small}>{small}</Text> : null}
        </>
      ) : null}</Reveal>
      <Reveal from={0} style={[styles.buttonPlace, { bottom: room.foot }]}>
        {button ? <DarkButton label={button} onPress={onPress} /> : null}
      </Reveal>
      {children}
    </View>
  );
}

/** Reads the words of a new page aloud, for a screen reader. */
function Said({ words }: { words: string | null }) {
  useEffect(() => {
    if (words) AccessibilityInfo.announceForAccessibility(words.replace('\n', ' '));
  }, [words]);
  return null;
}

/** The same whichever look is chosen, as the story is always dark. */
function DarkButton({ label, onPress }: { label: string; onPress(): void }) {
  return (
    <Press sinks onPress={onPress} accessibilityRole="button" style={styles.button}>
      <Text maxFontSizeMultiplier={MOST} style={styles.buttonText}>{label}</Text>
    </Press>
  );
}

/** What is drawn for a usual phone, scaled to this one. */
function Drawn({ room, children }: { room: Room; children: ReactNode }) {
  return (
    <View style={[styles.drawn, { left: (room.width - ART.width) / 2, top: (room.art - ART.height) / 2, transform: [{ scale: room.scale.art }] }]}>
      {children}
    </View>
  );
}

function Sitting({ room, mood }: { room: Room; mood: 'back' | 'happy' }) {
  return <View style={[styles.sitting, { bottom: -room.cat * BELOW }]}><Nyala size={room.cat} mood={mood} dark /></View>;
}

/** Where on the island its lights spread from, as shares of its picture. */
const HEART = { x: 217 / 390, y: 195 / 300 };
const SPREAD_MS = 2600;
/** Before that, for the page to fade in. */
const HOLD_MS = 500;
/** Too small to see. */
const SPECK = 0.02;

/** The island, drawn by its bus stops. `lit`: yellow spreads over it. With Reduce Motion on, it only fades. */
function Island({ room, lit }: { room: Room; lit: boolean }) {
  const still = useReducedMotion();
  const [spread] = useState(() => new Animated.Value(SPECK));
  const [whole] = useState(() => new Animated.Value(1));
  useEffect(() => {
    if (!lit) return;
    const run = Animated.timing(spread, {
      toValue: 1, delay: HOLD_MS, duration: still ? MOVE_MS : SPREAD_MS, easing: still ? SETTLE : Easing.bezier(0.3, 0.1, 0.3, 1), useNativeDriver: true,
    });
    run.start();
    return () => run.stop();
  }, [lit, still, spread]);

  const width = ART.width * room.scale.island;
  const height = 300 * room.scale.island;
  const x = width * HEART.x;
  const y = height * HEART.y;
  // Reaches the furthest corner.
  const r = Math.ceil(Math.hypot(Math.max(x, width - x), Math.max(y, height - y)));
  const circle = { left: x - r, top: y - r, width: 2 * r, height: 2 * r };
  const grown = (scale: Animated.Value | Animated.AnimatedDivision) => (still ? undefined : { transform: [{ scale }] });
  const opacity = spread.interpolate({ inputRange: [SPECK, still ? 1 : SPECK * 2], outputRange: [0, 1], extrapolate: 'clamp' });
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={lit ? 'Singapore with every bus stop lit yellow' : 'Singapore, drawn by its bus stops, all dark'}
      style={{ position: 'absolute', width, height, left: (room.width - width) / 2, top: Math.max(room.top + 40, (room.top + 40 + room.art - 70 - height) / 2) }}
    >
      <Image source={DARK} style={{ width, height }} />
      {lit ? (
        // A round window that grows, with the picture in it shrunk by as much, so that the picture holds still.
        <Animated.View style={[styles.window, circle, { borderRadius: r, opacity }, grown(spread)]}>
          <Animated.View style={[{ width: 2 * r, height: 2 * r }, grown(Animated.divide(whole, spread))]}>
            <Image source={LIT} style={{ position: 'absolute', left: r - x, top: r - y, width, height }} />
          </Animated.View>
        </Animated.View>
      ) : null}
    </View>
  );
}

/** Stops around you on the last page: across, down, and whether lit. */
const AROUND: [x: number, y: number, lit: boolean][] = [
  [62, 250, false], [104, 180, false], [196, 140, false], [300, 172, false], [338, 262, false],
  [330, 448, true], [72, 398, true], [246, 206, true], [130, 300, true],
];

/** You among the stops, with a light going out from you, and Nyala looking up at you. */
function You() {
  const emoji = useEmoji();
  const still = useReducedMotion();
  const [ring] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (still) return;
    const run = Animated.loop(Animated.timing(ring, { toValue: 1, duration: 2600, easing: Easing.out(Easing.quad), useNativeDriver: true }));
    run.start();
    return () => run.stop();
  }, [still, ring]);
  const between = (outputRange: number[]) => ring.interpolate({ inputRange: [0, 1], outputRange });
  return (
    <>
      <Animated.View style={[styles.ring, still ? styles.ringStill : { opacity: between([0.32, 0]), transform: [{ scale: between([0.55, 1]) }] }]} />
      {AROUND.map(([x, y, lit]) => (
        <View key={`${x} ${y}`} style={[styles.spot, { left: x, top: y }]}>
          {lit ? <View style={styles.glow} /> : null}
          <View style={[styles.stop, lit && styles.stopLit]} />
        </View>
      ))}
      <View style={styles.you}><Emoji emoji={emoji} size={86} /></View>
      <View style={styles.beside}><Nyala size={75} mood="up" dark /></View>
    </>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: GROUND },
  page: { flex: 1, backgroundColor: GROUND, overflow: 'hidden' },
  art: { borderBottomWidth: 1, borderBottomColor: 'transparent' },
  ledge: { borderBottomColor: d.line },
  drawn: { position: 'absolute', width: ART.width, height: ART.height },
  sitting: { position: 'absolute', right: 20 },
  words: { position: 'absolute', left: 24, right: 24 },
  title: { color: d.ink, fontSize: 32, lineHeight: 37, fontWeight: '700', letterSpacing: -0.2 },
  count: { fontVariant: ['tabular-nums'] },
  yellow: { color: theme.accent, fontWeight: '700' },
  text: { marginTop: 10, color: d.mute, fontSize: 18, lineHeight: 25 },
  small: { marginTop: 10, color: d.mute, fontSize: 15, lineHeight: 21 },
  buttonPlace: { position: 'absolute', left: 20, right: 20 },
  button: { height: BUTTON, borderRadius: BUTTON / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: d.button },
  buttonText: { color: d.onButton, fontSize: 19, fontWeight: '600' },
  skipPlace: { position: 'absolute', right: 8 },
  skip: { minHeight: 44, paddingHorizontal: 16, justifyContent: 'center' },
  skipText: { color: d.mute, fontSize: 16, fontWeight: '600' },
  window: { position: 'absolute', overflow: 'hidden' },
  ring: { position: 'absolute', left: 35, top: 200, width: 320, height: 320, borderRadius: 160, backgroundColor: theme.alert },
  ringStill: { opacity: 0.12, transform: [{ scale: 0.8 }] },
  spot: { position: 'absolute', width: 0, height: 0 },
  glow: { position: 'absolute', left: -16, top: -16, width: 32, height: 32, borderRadius: 16, backgroundColor: theme.accent, opacity: 0.22 },
  stop: {
    position: 'absolute', left: -8, top: -8, width: 16, height: 16, borderRadius: 8, borderWidth: 3,
    borderColor: theme.mapDark.stop, backgroundColor: GROUND,
  },
  stopLit: { borderWidth: 2.5, borderColor: theme.accentPale, backgroundColor: theme.accent },
  you: {
    position: 'absolute', left: 145, top: 310, width: 100, height: 100, borderRadius: 50, borderWidth: 7, borderColor: theme.alert,
    backgroundColor: '#ffffff', alignItems: 'center', justifyContent: 'center',
  },
  beside: { position: 'absolute', left: 246, top: 346 },
});
