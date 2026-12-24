import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MyStopsPanel } from '../components/MyStopsPanel';
import { BackLink } from '../components/ui/Button';
import { usePalette } from '../hooks/usePalette';
import { goBack } from '../lib/goBack';

/** The My Stops tab as a screen of its own, for a rider whose tabs are hidden by the ride. */
export default function MyStops() {
  const p = usePalette();
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.screen, { paddingBottom: insets.bottom, backgroundColor: p.bg }]}>
      <View style={styles.back}><BackLink label="Trip" onPress={goBack} /></View>
      <MyStopsPanel />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  back: { paddingHorizontal: 20 },
});
