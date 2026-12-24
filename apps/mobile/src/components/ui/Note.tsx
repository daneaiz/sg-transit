import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { usePalette } from '../../hooks/usePalette';
import { Appear } from './Appear';
import { Text } from './Text';

/** What an empty or failed list says instead, and what to do about it. */
export function Note({ title, text, boxed, children }: {
  title?: string; text?: string;
  /** Centred in a light outline. */
  boxed?: boolean;
  children?: ReactNode;
}) {
  const p = usePalette();
  return (
    <Appear style={[styles.note, boxed && [styles.boxed, { borderColor: p.line }]]}>
      {title ? <Text accessibilityRole="header" style={[styles.title, boxed && styles.centred, { color: p.ink }]}>{title}</Text> : null}
      {text ? <Text style={[styles.text, boxed && styles.centred, { color: p.mute }]}>{text}</Text> : null}
      {children ? <View style={styles.action}>{children}</View> : null}
    </Appear>
  );
}

const styles = StyleSheet.create({
  note: { paddingHorizontal: 20, paddingVertical: 24, gap: 4 },
  boxed: { marginHorizontal: 20, paddingVertical: 28, alignItems: 'center', borderWidth: 1, borderRadius: 10 },
  centred: { textAlign: 'center' },
  title: { fontSize: 20, fontWeight: '700' },
  text: { fontSize: 16, lineHeight: 22 },
  action: { marginTop: 12 },
});
