import { StyleSheet, View } from 'react-native';
import { usePalette } from '../../hooks/usePalette';
import { Icon } from '../ui/Icons';
import { Press } from '../ui/Press';
import { Text } from '../ui/Text';

export function Heading({ text }: { text: string }) {
  const p = usePalette();
  return <Text accessibilityRole="header" style={[styles.heading, { color: p.ink }]}>{text}</Text>;
}

/** Adds to the list above it. */
export function AddButton({ label, onPress }: { label: string; onPress(): void }) {
  const p = usePalette();
  return (
    <View style={styles.around}>
      <Press sinks onPress={onPress} accessibilityRole="button" accessibilityLabel={label} style={[styles.add, { backgroundColor: p.panel }]}>
        <Icon name="plus" size={20} color={p.ink} />
        <Text style={[styles.addText, { color: p.ink }]}>{label}</Text>
      </Press>
    </View>
  );
}

const styles = StyleSheet.create({
  heading: { paddingHorizontal: 20, paddingTop: 20, paddingBottom: 2, fontSize: 19, fontWeight: '700' },
  around: { paddingHorizontal: 20, paddingTop: 20 },
  add: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 50, borderRadius: 25 },
  addText: { fontSize: 17, fontWeight: '600' },
});
