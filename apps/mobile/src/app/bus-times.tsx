import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BusesPanel } from '../components/BusesPanel';

/** The Buses tab as a screen of its own, for a rider whose tabs are hidden by the ride. */
export default function BusTimes() {
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, paddingBottom: insets.bottom }}>
      <BusesPanel />
    </View>
  );
}
