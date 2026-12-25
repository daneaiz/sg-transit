import { StyleSheet } from 'react-native';
import { theme } from '@transport/shared';
import { usePalette } from '../../hooks/usePalette';
import { ONEMAP_ATTRIBUTION } from '../../lib/mapData';
import { OSM_ATTRIBUTION } from '../../lib/osmStyle';
import { Text } from './Text';

/** Whose map it is: OneMap and OpenStreetMap both ask for this on every map that uses them. OneMap's is light in both modes. */
export function MapCredit({ bottom = 8, osm }: { bottom?: number; osm?: boolean }) {
  const own = usePalette();
  const p = osm ? own : theme.light;
  const credit = osm ? OSM_ATTRIBUTION : ONEMAP_ATTRIBUTION;
  return (
    <Text style={[styles.credit, { bottom, color: p.mute, backgroundColor: `${p.bg}cc` }]} accessibilityLabel={`Map data ${credit}`}>
      {credit}
    </Text>
  );
}

const styles = StyleSheet.create({
  credit: {
    position: 'absolute', left: 12, paddingHorizontal: 5, paddingVertical: 1, borderRadius: 3, overflow: 'hidden', fontSize: 11,
  },
});
