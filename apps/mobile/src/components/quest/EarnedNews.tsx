import { useEffect, useRef, useState } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { theme } from '@transport/shared';
import { MOVE_MS, SETTLE } from '../../lib/motion';
import { earnedNews, type Earned } from '../../lib/questHome';
import { earnedBadges } from '../../lib/badges';
import { Sticker } from '../trip/Sticker';
import { Press } from '../ui/Press';
import { Text } from '../ui/Text';
import { Confetti } from './Confetti';

/** Long enough to read, then it leaves by itself. */
const STAY_MS = 7000;

type Props = { earned: Earned; /** The XP held now. */ points: number; onPress(): void; onGone(): void };

/** Says what level and badges the last trip earned, over the map. A new level gets confetti. */
export function EarnedNews({ earned, points, onPress, onGone }: Props) {
  const still = useReducedMotion();
  const [shown] = useState(() => new Animated.Value(0));
  const gone = useRef(onGone);
  useEffect(() => {
    gone.current = onGone;
  });
  useEffect(() => {
    const move = (toValue: number, delay = 0) =>
      Animated.timing(shown, { toValue, delay, duration: MOVE_MS, easing: SETTLE, useNativeDriver: true });
    const run = Animated.sequence([move(1), move(0, STAY_MS)]);
    run.start(({ finished }) => {
      if (finished) gone.current();
    });
    return () => run.stop();
  }, [shown]);

  const news = earnedNews(earned, points);
  if (!news) return null;
  const [top] = earnedBadges(earned.badges);
  const drop = shown.interpolate({ inputRange: [0, 1], outputRange: [still ? 0 : -24, 0] });
  return (
    <View>
      {earned.level !== undefined && !still ? <Confetti /> : null}
      <Animated.View style={{ opacity: shown, transform: [{ translateY: drop }] }}>
        <Press sinks onPress={onPress} accessibilityRole="button" accessibilityLiveRegion="polite" style={styles.news}>
          {earned.level === undefined ? <Sticker id={top.badge.id} level={top.level} size={60} /> : (
            <View style={styles.level}><Text style={styles.levelText}>{earned.level}</Text></View>
          )}
          <View style={styles.words}>
            <Text style={styles.title}>{news.title}</Text>
            <Text style={styles.text}>{news.text}</Text>
          </View>
        </Press>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  news: {
    flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 12, paddingLeft: 12, paddingRight: 16,
    borderRadius: 10, backgroundColor: theme.accent, boxShadow: `0 1px 0 ${theme.light.edge}`,
  },
  level: {
    width: 46, height: 46, borderRadius: 23, backgroundColor: theme.onAccent, alignItems: 'center', justifyContent: 'center',
  },
  levelText: { color: '#ffffff', fontSize: 22, lineHeight: 26, fontWeight: '700' },
  words: { flex: 1, gap: 1 },
  title: { color: theme.onAccent, fontSize: 19, lineHeight: 23, fontWeight: '700' },
  text: { color: theme.onAccent, fontSize: 15, lineHeight: 20 },
});
