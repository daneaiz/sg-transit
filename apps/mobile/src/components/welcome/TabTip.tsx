import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Animated, Easing, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { useMode } from '../../hooks/useSettings';
import { usePalette } from '../../hooks/usePalette';
import { MOVE_MS, SETTLE } from '../../lib/motion';
import { NEW_TABS, tipPlace, type Tab } from '../../lib/tabTips';
import { TABS } from '../TabBar';
import { Reveal } from '../ui/Appear';
import { FootFade } from '../ui/FootFade';
import { Icon } from '../ui/Icons';
import { Press } from '../ui/Press';
import { Text } from '../ui/Text';
import { BELOW, MIDDLE, Nyala } from './Nyala';

const CAT = 58;
const BUBBLE = 306;
/** From the tabs up to the bubble, over his ears. */
const OVER = 71;
/** How far up the screen fades behind them. */
const VEIL = 230;
const TROT_MS = 450;

type Words = { title: string; text: string };

/** Nyala on the tab bar, above the tab just opened for the first time, saying what it is for. He trots from one to the next. */
export function TabTip({ tab, words, onClose }: { /** The tab he is on about; null for none. */ tab: Tab | null; words: Words | null; onClose(): void }) {
  const p = usePalette();
  const dark = useMode() === 'dark';
  const still = useReducedMotion();
  const { width } = useWindowDimensions();
  const bubble = Math.min(BUBBLE, width - 32);
  const place = (of: Tab) => tipPlace(TABS.findIndex((t) => t.key === of), TABS.length, width, bubble);
  const [x] = useState(() => new Animated.Value(0));
  const [step] = useState(() => new Animated.Value(0));
  const out = useRef(false);

  const at = tab === null ? null : place(tab).middle - CAT * MIDDLE;
  useEffect(() => {
    if (at === null) {
      out.current = false;
      return;
    }
    if (!out.current || still) {
      // Not there yet: he appears in his place.
      out.current = true;
      x.setValue(at);
      return;
    }
    step.setValue(0);
    const run = Animated.parallel([
      Animated.timing(x, { toValue: at, duration: TROT_MS, easing: SETTLE, useNativeDriver: true }),
      Animated.timing(step, { toValue: 1, duration: TROT_MS, easing: Easing.linear, useNativeDriver: true }),
    ]);
    run.start();
    return () => run.stop();
  }, [at, still, x, step]);

  const said = tab && words ? `${words.title}. ${words.text}` : null;
  useEffect(() => {
    if (said) AccessibilityInfo.announceForAccessibility(`Nyala the cat says: ${said}`);
  }, [said]);

  const hop = step.interpolate({ inputRange: [0, 0.25, 0.5, 0.75, 1], outputRange: [0, -5, 0, -5, 0] });
  const cat = <Nyala size={CAT} mood="happy" dark={dark} />;
  return (
    <View pointerEvents="box-none" style={StyleSheet.absoluteFill}>
      <Shown on={tab !== null}>
        <FootFade tall={VEIL} />
        {still ? null : <Animated.View style={[styles.cat, { transform: [{ translateX: x }, { translateY: hop }] }]}>{cat}</Animated.View>}
      </Shown>
      {NEW_TABS.map((of) => {
        const { middle, left } = place(of);
        return (
          <Reveal key={of} from={6} pointerEvents="box-none" style={StyleSheet.absoluteFill}>{of === tab && words ? (
            <>
              {still ? <View style={[styles.cat, { left: middle - CAT * MIDDLE }]}>{cat}</View> : null}
              <View style={[styles.bubble, { left, width: bubble, backgroundColor: p.button }]}>
                <View style={[styles.arrow, { left: middle - left - 6, backgroundColor: p.button }]} />
                <Text style={[styles.title, { color: p.onButton }]}>{words.title}</Text>
                <Text style={[styles.text, { color: p.onButton }]}>{words.text}</Text>
                <Press onPress={onClose} accessibilityRole="button" accessibilityLabel="Close this tip" style={styles.close}>
                  <Icon name="x" size={18} color={p.onButton} />
                </Press>
              </View>
            </>
          ) : null}</Reveal>
        );
      })}
    </View>
  );
}

/** Fades what is always there in and out, so that he can be moved while out of sight. */
function Shown({ on, children }: { on: boolean; children: ReactNode }) {
  const [seen] = useState(() => new Animated.Value(on ? 1 : 0));
  useEffect(() => {
    const run = Animated.timing(seen, { toValue: on ? 1 : 0, duration: MOVE_MS, easing: SETTLE, useNativeDriver: true });
    run.start();
    return () => run.stop();
  }, [seen, on]);
  return <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity: seen }]}>{children}</Animated.View>;
}

const styles = StyleSheet.create({
  cat: { position: 'absolute', left: 0, bottom: -CAT * BELOW },
  bubble: { position: 'absolute', bottom: OVER, paddingLeft: 16, paddingRight: 44, paddingTop: 12, paddingBottom: 14, borderRadius: 12 },
  arrow: { position: 'absolute', bottom: -5, width: 12, height: 12, transform: [{ rotate: '45deg' }] },
  title: { fontSize: 17, lineHeight: 22, fontWeight: '700' },
  text: { marginTop: 2, fontSize: 16, lineHeight: 21, fontWeight: '500' },
  close: { position: 'absolute', right: 0, top: 0, width: 44, height: 44, alignItems: 'center', justifyContent: 'center', opacity: 0.7 },
});
