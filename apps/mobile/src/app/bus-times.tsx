import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BusesPanel } from '../components/BusesPanel';
import { BackLink } from '../components/ui/Button';
import { usePalette } from '../hooks/usePalette';
import { goBack } from '../lib/goBack';

/** The Buses tab as a screen of its own, for a rider whose tabs are hidden by the ride. */
export default function BusTimes() {
  const p = usePalette();
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.screen, { paddingBottom: insets.bottom, backgroundColor: p.bg }]}>
      <View style={styles.back}><BackLink label="Trip" onPress={goBack} /></View>
      <BusesPanel />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  back: { paddingHorizontal: 20 },
});
