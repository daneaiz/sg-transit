import { useLocalSearchParams } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SavedPanel } from '../components/SavedPanel';
import { BackLink } from '../components/ui/Button';
import { usePalette } from '../hooks/usePalette';
import { goBack } from '../lib/goBack';
import { planTrip } from '../lib/planTo';

/** What the rider has saved, on a screen of its own. added: a trip was just saved, which led here. */
export default function SavedRoute() {
  const p = usePalette();
  const insets = useSafeAreaInsets();
  const { added } = useLocalSearchParams<{ added?: string }>();
  return (
    <View style={[styles.fill, { backgroundColor: p.bg }]}>
      <View style={styles.side}><BackLink label="Back" onPress={goBack} /></View>
      <SavedPanel added={added !== undefined} foot={insets.bottom} onPlan={planTrip} />
    </View>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1 }, side: { paddingHorizontal: 20 } });
