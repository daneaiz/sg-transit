import { StyleSheet, View } from 'react-native';
import { planReward, type Collection, type TripPlan } from '@transport/shared';
import { useNow } from '../../hooks/useNow';
import { usePalette } from '../../hooks/usePalette';
import { lightApp } from '../../lib/flavour';
import { arriveBy, walkAndChanges } from '../../lib/arrive';
import { boardAt, legLabel, newOnTheWay } from '../../lib/tripPlanner';
import { Icon } from '../ui/Icons';
import { LegPlate } from '../ui/Plate';
import { Press } from '../ui/Press';
import { Text } from '../ui/Text';

type Props = {
  plan: TripPlan;
  collection: Collection;
  /** When it leaves, for a trip that is hours away: "Tomorrow, leave 5:47 am". */
  leave?: string;
  onPress(): void;
};

/** A trip option: how long it takes, what it earns or when it gets there, and the way there. */
export function PlanCard({ plan, collection, leave, onPress }: Props) {
  const p = usePalette();
  const reward = planReward(plan, collection);
  const now = useNow();
  const arrive = `by ${arriveBy(plan, now)}`;
  const [corner, under] = lightApp ? [arrive, walkAndChanges(plan)] : [`${reward.points} XP`, newOnTheWay(reward)];
  const board = boardAt(plan);
  const spoken = (lightApp ? [`${plan.minutes} minutes`, arrive, under] : [`Earn ${corner}`, under, `${plan.minutes} minutes`]).filter(Boolean).join(', ');
  return (
    <Press
      sinks
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${leave ? `${leave}. ` : ''}${spoken}: ${plan.legs.map(legLabel).join(', ')}${board ? `. ${board}` : ''}`}
      style={[styles.card, { backgroundColor: p.card, boxShadow: `0 1px 0 ${p.edge}` }]}
    >
      {leave ? <Text style={[styles.leave, { color: p.ink }]}>{leave}</Text> : null}
      <View style={styles.top}>
        <Text style={[styles.minutes, { color: p.ink }]}>{plan.minutes} min</Text>
        <Text style={[styles.xp, { color: p.ink }]}>{corner}</Text>
      </View>
      {under ? <Text style={[styles.soft, { color: p.mute }]}>{under}</Text> : null}
      {board ? <Text style={[styles.board, { color: p.ink }]}>{board}</Text> : null}
      <View style={styles.legs}>
        {plan.legs.map((leg, i) => (
          // The arrow stays with the step before it, so no row starts with one.
          <View key={i} style={styles.leg}>
            {leg.mode === 'walk'
              ? <Text style={[styles.soft, { color: p.mute }]}>{legLabel(leg)}</Text>
              : <LegPlate leg={leg} size="small" />}
            {i < plan.legs.length - 1 ? (
              <View style={styles.arrow}><Icon name="chevron-right" size={12} color={p.mute} /></View>
            ) : null}
          </View>
        ))}
      </View>
    </Press>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: 12, padding: 16, borderRadius: 10 },
  leave: { marginBottom: 3, fontSize: 15, fontWeight: '600' },
  top: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 12 },
  minutes: { fontSize: 23, lineHeight: 28, fontWeight: '700' },
  xp: { fontSize: 18, fontWeight: '700' },
  soft: { fontSize: 15 },
  board: { marginTop: 10, fontSize: 15, fontWeight: '600' },
  legs: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 6, rowGap: 8, marginTop: 8 },
  leg: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  arrow: { opacity: 0.6 },
});
