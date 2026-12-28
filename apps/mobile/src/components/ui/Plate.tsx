import { StyleSheet, View } from 'react-native';
import type { TripLeg } from '@transport/shared';
import { usePalette } from '../../hooks/usePalette';
import { chipText, lineColor } from '../../lib/tripPlanner';
import { Text } from './Text';

const SIZES = { tiny: 15, small: 18, medium: 21, big: 27, large: 40 } as const;

/** A bus number as on the front of the bus. `faint` when the bus is not running, or its times may be old. */
export function Plate({ label, size = 'medium', faint }: { label: string; size?: keyof typeof SIZES; faint?: boolean }) {
  const p = usePalette();
  return <Tag label={label} size={size} fill={faint ? p.mute : p.button} ink={p.onButton} />;
}

/** An MRT line's code in its colour. */
export function LineTag({ line, size = 'small' }: { line: string; size?: keyof typeof SIZES }) {
  const fill = lineColor(line);
  return <Tag label={line} size={size} fill={fill} ink={chipText(fill)} />;
}

/** The bus or line of a leg. */
export const LegPlate = ({ leg, size }: { leg: TripLeg; size?: keyof typeof SIZES }) =>
  leg.mode === 'mrt' ? <LineTag line={leg.service} size={size} /> : <Plate label={leg.service} size={size} />;

function Tag({ label, size, fill, ink }: { label: string; size: keyof typeof SIZES; fill: string; ink: string }) {
  const font = SIZES[size];
  return (
    <View style={[styles.tag, { backgroundColor: fill, paddingHorizontal: font * 0.42 }]}>
      <Text condensed numberOfLines={1} style={{ color: ink, fontSize: font, lineHeight: Math.round(font * 1.32) }}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  tag: { alignItems: 'center', borderRadius: 4 },
});
