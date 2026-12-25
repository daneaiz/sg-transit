import { createContext, useContext, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { theme, type Palette } from '@transport/shared';
import { Press } from './Press';

const Colors = createContext<Palette>(theme.light);

/** Map buttons joined in one block. Light, unless given the palette of a map that turns dark. */
export function MapButtons({ palette = theme.light, children }: { palette?: Palette; children: ReactNode }) {
  return (
    <Colors.Provider value={palette}>
      <View style={[styles.block, { backgroundColor: palette.bg, boxShadow: `0 1px 0 ${palette.edge}` }]}>{children}</View>
    </Colors.Provider>
  );
}

/** `under` draws the line between it and the button above. */
export function MapButton({ label, faint, under, onPress, children }: {
  label: string; faint?: boolean; under?: boolean; onPress(): void; children: ReactNode;
}) {
  const { line } = useContext(Colors);
  return (
    <Press onPress={onPress} accessibilityRole="button" accessibilityLabel={label} style={[styles.button, under && [styles.under, { borderTopColor: line }]]}>
      <View style={faint && styles.faint}>{children}</View>
    </Press>
  );
}

const styles = StyleSheet.create({
  block: { borderRadius: 22 },
  button: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  under: { borderTopWidth: 1 },
  faint: { opacity: 0.35 },
});
