import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { usePalette } from '../../hooks/usePalette';
import { Text } from './Text';

/** What an empty or failed list says instead, and what to do about it. */
export function Note({ title, text, children }: { title?: string; text?: string; children?: ReactNode }) {
  const p = usePalette();
  return (
    <View style={styles.note}>
      {title ? <Text accessibilityRole="header" style={[styles.title, { color: p.ink }]}>{title}</Text> : null}
      {text ? <Text style={[styles.text, { color: p.mute }]}>{text}</Text> : null}
      {children ? <View style={styles.action}>{children}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  note: { paddingHorizontal: 20, paddingVertical: 24, gap: 4 },
  title: { fontSize: 20, fontWeight: '700' },
  text: { fontSize: 16, lineHeight: 22 },
  action: { marginTop: 12 },
});
