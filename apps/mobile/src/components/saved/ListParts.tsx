import { StyleSheet, View } from 'react-native';
import { usePalette } from '../../hooks/usePalette';
import { Icon } from '../ui/Icons';
import { Press } from '../ui/Press';
import { SectionHead, type HeadIcon } from '../ui/SectionHead';
import { Text } from '../ui/Text';

export const Heading = ({ text, icon }: { text: string; icon: HeadIcon }) => <SectionHead title={text} icon={icon} style={styles.heading} />;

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
  heading: { paddingTop: 20 },
  around: { paddingHorizontal: 20, paddingTop: 20 },
  add: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 50, borderRadius: 25 },
  addText: { fontSize: 17, fontWeight: '600' },
});
