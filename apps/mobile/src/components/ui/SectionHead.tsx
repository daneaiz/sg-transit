import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { usePalette } from '../../hooks/usePalette';
import { Text } from './Text';

/** Names the part of a list below it: a band from edge to edge, so that it is not taken for one of the rows. */
export function SectionHead({ title, lead, end, style }: {
  title: string;
  /** Before the name. */
  lead?: ReactNode;
  /** At the far end of the band. */
  end?: ReactNode;
  /** For the space around it. */
  style?: StyleProp<ViewStyle>;
}) {
  const p = usePalette();
  return (
    <View style={style}>
      <View style={[styles.band, { backgroundColor: p.panel }]}>
        {lead}
        <Text accessibilityRole="header" style={[styles.title, { color: p.ink }]}>{title}</Text>
        {end}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  band: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 40, paddingHorizontal: 20 },
  title: { flex: 1, fontSize: 17, lineHeight: 22, fontWeight: '700' },
});
