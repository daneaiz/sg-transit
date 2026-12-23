import { StyleSheet, Text, View, useColorScheme } from 'react-native';
import { theme } from '@transport/shared';
import { Planner } from '../../components/trip/Planner';
import { useQuest } from '../../hooks/useQuest';

export default function Trips() {
  const p = useColorScheme() === 'dark' ? theme.dark : theme.light;
  const { trip, collection, start } = useQuest();
  if (!trip) return <Planner collection={collection} onStart={start} />;
  // Placeholder until the ride view is built.
  return (
    <View style={[styles.center, { backgroundColor: p.bg }]}>
      <Text style={[styles.title, { color: p.ink }]}>Trip to {trip.to} in progress</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  title: { fontSize: 18, fontWeight: '700', textAlign: 'center' },
});
