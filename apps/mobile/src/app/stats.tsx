import { StyleSheet, View } from 'react-native';
import { StatsPanel } from '../components/StatsPanel';
import { BackLink } from '../components/ui/Button';
import { usePalette } from '../hooks/usePalette';
import { goBack } from '../lib/goBack';

/** The Me tab as a screen of its own, for a rider whose tabs are hidden by the ride. */
export default function Stats() {
  const p = usePalette();
  return (
    <View style={[styles.screen, { backgroundColor: p.bg }]}>
      <View style={styles.back}><BackLink label="Trip" onPress={goBack} /></View>
      <StatsPanel />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  back: { paddingHorizontal: 20 },
});
