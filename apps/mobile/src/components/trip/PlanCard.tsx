import { Pressable, StyleSheet, Text, View, useColorScheme } from 'react-native';
import { estimatePlan, theme, type Collection, type TripPlan } from '@transport/shared';
import { legLabel } from '../../lib/tripPlanner';
import { LegChip } from './LegChip';

export function PlanCard({ plan, collection, onPress }: { plan: TripPlan; collection: Collection; onPress(): void }) {
  const p = useColorScheme() === 'dark' ? theme.dark : theme.light;
  const points = estimatePlan(plan, collection).reduce((sum, row) => sum + row.points, 0);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${plan.minutes} minutes: ${plan.legs.map(legLabel).join(', ')}. You could earn ${points} points`}
      style={[styles.card, { backgroundColor: p.panel, borderColor: p.line }]}
    >
      <Text style={[styles.minutes, { color: p.ink }]}>{plan.minutes} min</Text>
      <View style={styles.chips}>
        {plan.legs.map((leg, i) => (
          <LegChip key={i} leg={leg} />
        ))}
      </View>
      <Text style={{ color: p.mute }}>You could earn {points} pts</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { marginHorizontal: 12, marginVertical: 6, padding: 12, borderWidth: 1, borderRadius: theme.radius, gap: 8 },
  minutes: { fontSize: 20, fontWeight: '700' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
});
