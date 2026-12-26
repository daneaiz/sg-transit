import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { usePalette } from '../../hooks/usePalette';
import { useMode } from '../../hooks/useSettings';
import { Button } from './Button';
import { Drawer } from './Drawer';
import { Press } from './Press';
import { Text } from './Text';

/** theme.alert is too faint for words, so each mode has its own red. */
export const DANGER = { light: '#c2321f', dark: '#ff8a78' };

/** Asks before doing what cannot be undone, from the foot of the screen. Staying is the easy choice. Mounted only while open. */
export function Confirm({ name, title, body, stay, go, closing, onStay, onGo, onClose, children }: {
  /** What it is about, for "Close start over". */
  name: string;
  title: string;
  body: string;
  /** The words on the button that changes nothing, and on the one that goes ahead. */
  stay: string;
  go: string;
  closing: boolean;
  onStay(): void;
  onGo(): void;
  /** It has slid away. */
  onClose(): void;
  /** Goes under the body. */
  children?: ReactNode;
}) {
  const p = usePalette();
  const mode = useMode();
  return (
    <Drawer
      name={name}
      closing={closing}
      onClose={onClose}
      top={
        <View>
          <Text accessibilityRole="header" style={[styles.title, { color: p.ink }]}>{title}</Text>
          <Text style={[styles.body, { color: p.mute }]}>{body}</Text>
          {children}
        </View>
      }
    >
      <View style={styles.actions}>
        <Button label={stay} onPress={onStay} />
        <Press onPress={onGo} disabled={closing} accessibilityRole="button" style={styles.go}>
          <Text style={[styles.goText, { color: DANGER[mode] }]}>{go}</Text>
        </Press>
      </View>
    </Drawer>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 26, lineHeight: 31, fontWeight: '700' },
  body: { marginTop: 10, fontSize: 17, lineHeight: 23 },
  actions: { paddingHorizontal: 20, paddingTop: 6 },
  go: { minHeight: 52, marginTop: 6, alignItems: 'center', justifyContent: 'center' },
  goText: { fontSize: 17, fontWeight: '600' },
});
