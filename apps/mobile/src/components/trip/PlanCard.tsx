import { Pressable, StyleSheet, Text, View, useColorScheme } from 'react-native';
import { planReward, theme, type Collection, type TripPlan } from '@transport/shared';
import { legLabel, newOnTheWay } from '../../lib/tripPlanner';
import { LegChip } from './LegChip';
import { Reward } from './Reward';

type Props = { plan: TripPlan; collection: Collection; /** Earns more than the other options. */ most: boolean; onPress(): void };

/** A trip option: what it earns first, then how long it takes and the way there. */
export function PlanCard({ plan, collection, most, onPress }: Props) {
  const p = useColorScheme() === 'dark' ? theme.dark : theme.light;
  const reward = planReward(plan, collection);
  const spoken = [`${reward.points} points`, most && 'most points', newOnTheWay(reward), `${plan.minutes} minutes`];
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Earn ${spoken.filter(Boolean).join(', ')}: ${plan.legs.map(legLabel).join(', ')}`}
      style={[styles.card, { backgroundColor: p.panel, borderColor: most ? theme.accent : p.line }]}
    >
      {most ? <Text style={[styles.most, { color: p.ink }]}>Most points</Text> : null}
      <Reward reward={reward} />
      <View style={styles.chips}>
        <Text style={[styles.minutes, { color: p.ink }]}>{plan.minutes} min</Text>
        {plan.legs.map((leg, i) => (
          <LegChip key={i} leg={leg} />
        ))}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { marginHorizontal: 12, marginVertical: 6, padding: 12, borderWidth: 2, borderRadius: theme.radius, gap: 10 },
  most: { fontSize: 13, fontWeight: '800' },
  minutes: { marginRight: 4, fontSize: 17, fontWeight: '700' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 },
});
