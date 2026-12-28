import { useImperativeHandle, useState, type Ref } from 'react';
import { StyleSheet, View } from 'react-native';
import { useChase } from '../../hooks/useChase';
import { usePalette } from '../../hooks/usePalette';
import { rulerOf } from '../../lib/ruler';
import { Appear } from './Appear';
import { Text } from './Text';

/** What the map shows now. */
type Seen = { zoom: number; lat: number };
export type MapRulerRef = { see(now: Seen): void };

const MOST = 100;

/** How far things are on a map, at its bottom right. Told of each move through its ref, so that the map is not drawn again. */
export function MapRuler({ start, bottom = 8, ref }: { start: Seen; bottom?: number; ref: Ref<MapRulerRef> }) {
  const p = usePalette();
  const [seen, setSeen] = useState(start);
  useImperativeHandle(ref, () => ({ see: setSeen }), []);
  const { label, width } = rulerOf(seen.zoom, seen.lat, MOST);
  const long = useChase(width, 0.25);
  return (
    <View
      pointerEvents="none" accessible accessibilityLabel={`Map scale: the ruler is ${label}`}
      style={[styles.ruler, { bottom, backgroundColor: `${p.bg}cc` }]}
    >
      <Appear key={label} from={0}><Text style={[styles.label, { color: p.ink }]}>{label}</Text></Appear>
      <View style={[styles.bar, { width: long, borderColor: p.ink }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  ruler: { position: 'absolute', right: 12, alignItems: 'flex-end', paddingHorizontal: 6, paddingTop: 1, paddingBottom: 5, borderRadius: 3 },
  label: { fontSize: 13, lineHeight: 17, fontWeight: '600' },
  bar: { height: 6, borderWidth: 2, borderTopWidth: 0 },
});
