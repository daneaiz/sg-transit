import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { usePalette } from '../../hooks/usePalette';
import { Icon } from './Icons';
import { Press } from './Press';
import { Text } from './Text';

/** The top of a screen in the light app: a round arrow back, and the title beside it. back: the screen it leads to. */
export function PageTop({ title, back, onBack }: { title: string; back: string; onBack(): void }) {
  const p = usePalette();
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.top, { paddingTop: insets.top + 8 }]}>
      <Press
        onPress={onBack}
        accessibilityRole="button"
        accessibilityLabel={`Back to ${back}`}
        hitSlop={8}
        style={[styles.back, { backgroundColor: p.panel }]}
      >
        <Icon name="chevron-left" size={24} color={p.ink} />
      </Press>
      <Text accessibilityRole="header" numberOfLines={1} style={[styles.title, { color: p.ink }]}>{title}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingBottom: 8 },
  back: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  title: { flex: 1, fontSize: 26, lineHeight: 32, fontWeight: '700' },
});
