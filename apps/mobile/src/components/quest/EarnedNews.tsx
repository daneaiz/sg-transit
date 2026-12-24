import { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { theme } from '@transport/shared';
import { badgeNews } from '../../lib/questHome';
import { BadgeIcon } from '../trip/BadgeGrid';
import { Text } from '../ui/Text';

/** Long enough to read, then it leaves by itself. */
const STAY_MS = 7000;

type Props = { /** Ids of the badges just earned. */ badges: string[]; onPress(): void; onGone(): void };

/** Says which badges the last trip earned, over the map. */
export function EarnedNews({ badges, onPress, onGone }: Props) {
  const still = useReducedMotion();
  const [shown] = useState(() => new Animated.Value(still ? 1 : 0));
  const gone = useRef(onGone);
  useEffect(() => {
    gone.current = onGone;
  });
  useEffect(() => {
    const move = (toValue: number, delay = 0) =>
      Animated.timing(shown, { toValue, delay, duration: still ? 0 : 260, useNativeDriver: true });
    const run = Animated.sequence([move(1), move(0, STAY_MS)]);
    run.start(({ finished }) => {
      if (finished) gone.current();
    });
    return () => run.stop();
  }, [shown, still]);

  const news = badgeNews(badges);
  if (!news) return null;
  const drop = shown.interpolate({ inputRange: [0, 1], outputRange: [-12, 0] });
  return (
    <Animated.View style={{ opacity: shown, transform: [{ translateY: drop }] }}>
      <Pressable onPress={onPress} accessibilityRole="button" accessibilityLiveRegion="polite" style={styles.news}>
        <BadgeIcon id={badges[0]} size={46} plain />
        <View style={styles.words}>
          <Text style={styles.title}>{news.title}</Text>
          <Text style={styles.text}>{news.text}</Text>
        </View>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  news: {
    flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 12, paddingLeft: 12, paddingRight: 16,
    borderRadius: 10, backgroundColor: theme.accent, boxShadow: `0 1px 0 ${theme.light.edge}`,
  },
  words: { flex: 1, gap: 1 },
  title: { color: theme.onAccent, fontSize: 19, lineHeight: 23, fontWeight: '700' },
  text: { color: theme.onAccent, fontSize: 15, lineHeight: 20 },
});
