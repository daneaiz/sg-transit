import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { usePalette } from '../../hooks/usePalette';
import { Text } from './Text';

/** The top of a tab's page: its name, what goes with it on the right, and a line below. Stays put as the page scrolls under it. */
export function PanelTop({ title, under, children }: { title: string; under?: ReactNode; children?: ReactNode }) {
  const p = usePalette();
  return (
    <View style={[styles.top, { borderBottomColor: p.line }]}>
      <View style={styles.words}>
        <Text accessibilityRole="header" style={[styles.title, { color: p.ink }]}>{title}</Text>
        {under}
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 20, paddingBottom: 12, borderBottomWidth: 1 },
  words: { flex: 1 },
  title: { fontSize: 32, lineHeight: 38, fontWeight: '700' },
});
