import { StyleSheet } from 'react-native';
import { usePalette } from '../../hooks/usePalette';
import { OSM_ATTRIBUTION } from '../../lib/osmStyle';
import { Text } from './Text';

/** Whose map it is: OpenStreetMap asks for this on every map that uses it. */
export function MapCredit({ bottom = 8 }: { bottom?: number }) {
  const p = usePalette();
  return (
    <Text style={[styles.credit, { bottom, color: p.mute, backgroundColor: `${p.bg}cc` }]} accessibilityLabel={`Map data ${OSM_ATTRIBUTION}`}>
      {OSM_ATTRIBUTION}
    </Text>
  );
}

const styles = StyleSheet.create({
  credit: {
    position: 'absolute', left: 12, paddingHorizontal: 5, paddingVertical: 1, borderRadius: 3, overflow: 'hidden', fontSize: 11,
  },
});
