import { StyleSheet, Text, View, useColorScheme } from 'react-native';
import { theme, type TripLeg } from '@transport/shared';
import { chipText, legLabel, lineColor } from '../../lib/tripPlanner';

export function LegChip({ leg }: { leg: TripLeg }) {
  const p = useColorScheme() === 'dark' ? theme.dark : theme.light;
  const walk = leg.mode === 'walk';
  const fill = walk ? 'transparent' : leg.mode === 'mrt' ? lineColor(leg.service) : theme.accent;
  return (
    <View style={[styles.chip, { backgroundColor: fill, borderColor: walk ? p.line : fill }]}>
      <Text style={[styles.text, { color: walk ? p.ink : chipText(fill) }]}>{legLabel(leg)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  chip: { alignSelf: 'flex-start', paddingHorizontal: 8, paddingVertical: 3, borderWidth: 1, borderRadius: theme.radius },
  text: { fontWeight: '700' },
});
