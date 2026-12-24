import { StyleSheet, Text, View, useColorScheme, type StyleProp, type ViewStyle } from 'react-native';
import { theme, type planReward } from '@transport/shared';
import { newOnTheWay } from '../../lib/tripPlanner';

/** What a trip would earn, and how much of it is new. */
export function Reward({ reward, upTo, style }: {
  reward: ReturnType<typeof planReward>;
  /** It is the most that can be earned, not what will be. */
  upTo?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const p = useColorScheme() === 'dark' ? theme.dark : theme.light;
  const fresh = newOnTheWay(reward);
  return (
    <View style={[styles.row, style]}>
      <Text style={styles.points}>{upTo ? 'Up to ' : ''}+{reward.points} pts</Text>
      {fresh ? <Text style={[styles.fresh, { color: p.ink }]}>{fresh}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 10, rowGap: 4 },
  points: {
    paddingHorizontal: 8, paddingVertical: 2, borderRadius: theme.radius, overflow: 'hidden',
    color: theme.onAccent, backgroundColor: theme.accent, fontSize: 20, fontWeight: '800',
  },
  fresh: { fontSize: 15, fontWeight: '600' },
});
