import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { theme } from '@transport/shared';
import { usePalette } from '../../hooks/usePalette';
import { useMode } from '../../hooks/useSettings';
import { useTripLocation } from '../../hooks/useTripLocation';
import { STORY, type StoryStep } from '../../lib/lightStory';
import { MOVE_MS } from '../../lib/motion';
import { lineColor } from '../../lib/tripPlanner';
import { Appear, Reveal } from '../ui/Appear';
import { Button } from '../ui/Button';
import { DrawnLine } from '../ui/DrawnLine';
import { LineTag, Plate } from '../ui/Plate';
import { Press } from '../ui/Press';
import { Said } from '../ui/Said';
import { Text } from '../ui/Text';
import { BELOW, Nyala } from '../welcome/Nyala';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const ISLAND = require('../../../assets/light/island.png');

/** Text grows with the phone's own size up to here, as each page has to fit without scrolling. */
const MOST = 1.3;
const CAT = 75;
const SET_OFF_MS = 350;
const BUS_MS = 1200;
const TRAIN_MS = 2400;
const LINE_MS = 1400;
/** From one MRT line setting off to the next. */
const NEXT_LINE_MS = 120;
/** How much the island's dots show, by themselves and under what is drawn on them. */
const DOTS = { alone: 0.65, under: 0.28 };

const WORDS = {
  small: { title: 'It’s a small island.', text: 'You’d be surprised how much of it you haven’t seen.' },
  across: { title: 'Breakfast in the east.\nSunset in the west.', text: 'One bus, one train, a whole island in between.' },
  ask: { title: 'Where to first?', text: 'Your location finds the stops near you. Nyala the cat is coming along.' },
} satisfies Record<StoryStep, { title: string; text: string }>;
const STEPS: StoryStep[] = ['small', 'across', 'ask'];

/**
 * Told once to someone new: how much of the island a bus and a train can reach. Ends with the phone asking for its location,
 * if the rider wants that. The island stays put while the rest changes on it.
 */
export function LightWelcome({ onDone }: { onDone(): void }) {
  const p = usePalette();
  const dark = useMode() === 'dark';
  const insets = useSafeAreaInsets();
  const { width, height, fontScale } = useWindowDimensions();
  const { request } = useTripLocation(false);
  const [step, setStep] = useState<StoryStep>('small');
  const asking = useRef(false);
  const allow = () => {
    if (asking.current) return;
    asking.current = true;
    // The phone asks only once: with an answer already given, this goes straight on.
    void request().then(onDone);
  };

  const foot = Math.max(insets.bottom, 16);
  // The same for every page, so that nothing jumps from one to the next: the longest words, and two buttons.
  const under = 24 + 166 * Math.min(Math.max(fontScale, 1), MOST) + 116 + foot;
  const room = height - under;
  const clock = insets.top + 48;
  const scale = Math.max(0.5, Math.min(width / STORY.width, 1.4, (room - clock - 40) / STORY.height));
  const island = { width: STORY.width, height: STORY.height, left: (width - STORY.width) / 2, top: clock + (room - 40 - clock - STORY.height) / 2 };

  const on = (at: StoryStep, content: ReactNode) => (step === at ? content : null);
  return (
    <View style={[styles.screen, { backgroundColor: p.bg }]}>
      <Said words={`${WORDS[step].title} ${WORDS[step].text}`} />
      <View style={[styles.island, island, { transform: [{ scale }] }]} accessible accessibilityRole="image" accessibilityLabel="Singapore, drawn by its bus stops">
        <Dots under={step !== 'small'} color={p.ink} />
        <Reveal from={0} style={StyleSheet.absoluteFill}>{on('across', <Across />)}</Reveal>
        <Reveal from={0} style={StyleSheet.absoluteFill}>{on('ask', <Lines />)}</Reveal>
      </View>
      <View style={[styles.ledge, { top: room, backgroundColor: p.line }]} />
      {(['back', 'up'] as const).map((mood) => (
        <Reveal key={mood} from={0} pointerEvents="none" style={[styles.cat, { bottom: under - CAT * BELOW }]}>
          {(step === 'ask') === (mood === 'up') ? <Nyala size={CAT} mood={mood} dark={dark} /> : null}
        </Reveal>
      ))}
      {STEPS.map((at) => (
        <Reveal key={at} from={0} style={[styles.words, { top: room + 24 }]}>{on(at, (
          <>
            <Text accessibilityRole="header" maxFontSizeMultiplier={MOST} style={[styles.title, { color: p.ink }]}>{WORDS[at].title}</Text>
            {at === 'across' ? (
              <View style={styles.legs}>
                <Plate label="2" size="small" />
                <Text maxFontSizeMultiplier={MOST} style={[styles.text, { color: p.mute }]}>then</Text>
                <LineTag line="EW" />
              </View>
            ) : null}
            <Text maxFontSizeMultiplier={MOST} style={[styles.text, styles.said, { color: p.mute }]}>{WORDS[at].text}</Text>
          </>
        ))}</Reveal>
      ))}
      <Reveal from={0} style={[styles.actions, { bottom: foot }]}>{on('small', <Button label="Show me" onPress={() => setStep('across')} />)}</Reveal>
      <Reveal from={0} style={[styles.actions, { bottom: foot }]}>{on('across', <Button label="I’m in" onPress={() => setStep('ask')} />)}</Reveal>
      <Reveal from={0} style={[styles.actions, { bottom: foot }]}>{on('ask', (
        <>
          <Button label="Use my location" onPress={allow} />
          <Button plain label="Not now" onPress={onDone} />
        </>
      ))}</Reveal>
      <Reveal from={0} pointerEvents="box-none" style={[styles.skipPlace, { top: insets.top + 4 }]}>{step === 'ask' ? null : (
        <Press onPress={() => setStep('ask')} accessibilityRole="button" accessibilityLabel="Skip the story" style={styles.skip}>
          <Text maxFontSizeMultiplier={MOST} style={[styles.skipText, { color: p.mute }]}>Skip</Text>
        </Press>
      )}</Reveal>
    </View>
  );
}

/** Every bus stop. They dim to make way for what is drawn on them. */
function Dots({ under, color }: { under: boolean; color: string }) {
  const [shown] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const run = Animated.timing(shown, { toValue: under ? DOTS.under : DOTS.alone, duration: 2 * MOVE_MS, useNativeDriver: true });
    run.start();
    return () => run.stop();
  }, [shown, under]);
  return <Animated.Image source={ISLAND} tintColor={color} style={[styles.dots, { opacity: shown }]} />;
}

/** A red dot rides from one end of the island to the other, by bus and then by train. With Reduce Motion on it is there at once. */
function Across() {
  const p = usePalette();
  const still = useReducedMotion();
  const [at] = useState(() => new Animated.Value(still ? 1 : 0));
  const [there, setThere] = useState(still);
  useEffect(() => {
    if (still) return;
    const ride = (toValue: number, duration: number, delay = 0) =>
      Animated.timing(at, { toValue, duration, delay, easing: Easing.bezier(0.4, 0, 0.5, 1), useNativeDriver: true });
    const run = Animated.sequence([ride(STORY.change, BUS_MS, SET_OFF_MS), ride(1, TRAIN_MS)]);
    run.start(({ finished }) => {
      if (finished) setThere(true);
    });
    return () => run.stop();
  }, [at, still]);
  const place = (axis: 0 | 1) => at.interpolate({ inputRange: STORY.along, outputRange: STORY.way.map((point) => point[axis]) });
  return (
    <>
      <DrawnLine at={at} pieces={STORY.bus} color={p.ink} wide={5} />
      <DrawnLine at={at} pieces={STORY.train} color={lineColor('EW')} wide={5} />
      <View style={[styles.start, { left: STORY.start[0] - 7, top: STORY.start[1] - 7, borderColor: p.ink, backgroundColor: p.bg }]} />
      <Animated.View style={[styles.rider, { borderColor: p.bg, transform: [{ translateX: place(0) }, { translateY: place(1) }] }]} />
      <Name right place="Changi Village" when="Nasi lemak, 8am" bottom={STORY.height - STORY.start[1] + 14} />
      {there ? <Name place="Jurong Lake Gardens" when="Sunset, 7pm" bottom={STORY.height - STORY.end[1] + 14} /> : null}
    </>
  );
}

function Name({ place, when, right, bottom }: { place: string; when: string; right?: boolean; bottom: number }) {
  const p = usePalette();
  return (
    <Appear style={[styles.name, { bottom }, right ? styles.right : styles.left]}>
      <Text allowFontScaling={false} style={[styles.place, { color: p.ink }]}>{place}</Text>
      <Text allowFontScaling={false} style={[styles.when, { color: p.mute }]}>{when}</Text>
    </Appear>
  );
}

/** Every MRT line, each setting off a little after the last. */
function Lines() {
  const still = useReducedMotion();
  const [ats] = useState(() => STORY.lines.map(() => new Animated.Value(still ? 1 : 0)));
  useEffect(() => {
    if (still) return;
    const run = Animated.stagger(NEXT_LINE_MS, ats.map((at) =>
      Animated.timing(at, { toValue: 1, duration: LINE_MS, delay: MOVE_MS, easing: Easing.bezier(0.4, 0, 0.3, 1), useNativeDriver: true })));
    run.start();
    return () => run.stop();
  }, [ats, still]);
  return STORY.lines.map(({ code, pieces }, i) => <DrawnLine key={i} at={ats[i]} pieces={pieces} color={lineColor(code)} wide={3} />);
}

const styles = StyleSheet.create({
  screen: { flex: 1, overflow: 'hidden' },
  island: { position: 'absolute' },
  dots: { position: 'absolute', left: 0, top: 0, width: STORY.width, height: STORY.height },
  start: { position: 'absolute', width: 14, height: 14, borderRadius: 7, borderWidth: 3 },
  rider: { position: 'absolute', left: -9, top: -9, width: 18, height: 18, borderRadius: 9, borderWidth: 3, backgroundColor: theme.alert },
  name: { position: 'absolute' },
  left: { left: 14 },
  right: { right: 14, alignItems: 'flex-end' },
  place: { fontSize: 16, lineHeight: 20, fontWeight: '700' },
  when: { fontSize: 15, lineHeight: 19 },
  ledge: { position: 'absolute', left: 0, right: 0, height: 1 },
  cat: { position: 'absolute', right: 24 },
  words: { position: 'absolute', left: 24, right: 24 },
  title: { fontSize: 32, lineHeight: 37, fontWeight: '700' },
  legs: { flexDirection: 'row', alignItems: 'center', gap: 7, marginTop: 10, marginBottom: -4 },
  text: { fontSize: 18, lineHeight: 25 },
  said: { marginTop: 10 },
  actions: { position: 'absolute', left: 20, right: 20 },
  skipPlace: { position: 'absolute', right: 12 },
  skip: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 12 },
  skipText: { fontSize: 16, fontWeight: '600' },
});
