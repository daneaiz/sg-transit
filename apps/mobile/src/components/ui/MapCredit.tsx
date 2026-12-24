import { StyleSheet } from 'react-native';
import { theme } from '@transport/shared';
import { ONEMAP_ATTRIBUTION } from '../../lib/mapData';
import { Text } from './Text';

/** OneMap's terms ask for this on every map that uses it. */
export function MapCredit({ bottom = 8 }: { bottom?: number }) {
  return (
    <Text style={[styles.credit, { bottom }]} accessibilityLabel="Map data © OneMap, © Singapore Land Authority">
      {ONEMAP_ATTRIBUTION}
    </Text>
  );
}

const styles = StyleSheet.create({
  credit: {
    position: 'absolute', left: 12, paddingHorizontal: 5, paddingVertical: 1, borderRadius: 3, overflow: 'hidden',
    color: theme.light.mute, backgroundColor: '#ffffffcc', fontSize: 11,
  },
});
