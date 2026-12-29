import { StyleSheet } from 'react-native';
import { usePalette } from '../hooks/usePalette';
import type { Goal } from '../lib/questHome';
import { Text } from './ui/Text';

/** What to aim for next, on one line where it fits. */
export function GoalText({ goal }: { goal: Goal }) {
  const p = usePalette();
  return (
    <Text style={[styles.text, { color: p.mute }]}>
      {goal.lead} <Text style={[styles.name, { color: p.ink }]}>{goal.name}</Text>{goal.rest ? ` ${goal.rest}` : ''}
    </Text>
  );
}

const styles = StyleSheet.create({
  text: { flex: 1, fontSize: 16, lineHeight: 21 },
  name: { fontWeight: '600' },
});
