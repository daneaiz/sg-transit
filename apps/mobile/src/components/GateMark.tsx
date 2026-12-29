import { StyleSheet, View } from 'react-native';
import { usePalette } from '../hooks/usePalette';
import { ShortcutIcon } from './ui/Icons';

/** A saved shortcut on a map. */
export function GateMark() {
  const p = usePalette();
  return (
    <View accessible accessibilityLabel="Your shortcut" style={[styles.mark, { backgroundColor: p.button, borderColor: p.onButton }]}>
      <ShortcutIcon size={14} color={p.onButton} />
    </View>
  );
}

const styles = StyleSheet.create({
  mark: { width: 28, height: 28, borderRadius: 14, borderWidth: 2.5, alignItems: 'center', justifyContent: 'center' },
});
