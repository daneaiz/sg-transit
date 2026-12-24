import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { theme } from '@transport/shared';
import { Press } from './Press';

const l = theme.light;

/** Map buttons joined in one white block. Light in both modes, like the maps. */
export function MapButtons({ children }: { children: ReactNode }) {
  return <View style={styles.block}>{children}</View>;
}

/** `under` draws the line between it and the button above. */
export function MapButton({ label, faint, under, onPress, children }: {
  label: string; faint?: boolean; under?: boolean; onPress(): void; children: ReactNode;
}) {
  return (
    <Press onPress={onPress} accessibilityRole="button" accessibilityLabel={label} style={[styles.button, under && styles.under]}>
      <View style={faint && styles.faint}>{children}</View>
    </Press>
  );
}

const styles = StyleSheet.create({
  block: { borderRadius: 22, backgroundColor: l.bg, boxShadow: `0 1px 0 ${l.edge}` },
  button: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  under: { borderTopWidth: 1, borderTopColor: l.line },
  faint: { opacity: 0.35 },
});
