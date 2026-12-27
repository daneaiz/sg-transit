import type { ComponentProps, ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { theme } from '@transport/shared';
import { usePalette } from '../../hooks/usePalette';
import { Icon } from './Icons';
import { Press } from './Press';
import { Text } from './Text';

type Props = {
  label: string;
  onPress(): void;
  disabled?: boolean;
  /** Plain text, for the lesser of two choices. */
  plain?: boolean;
  /** Only as wide as its words. */
  small?: boolean;
  /** Puts the label on the left, after this icon, in a squarer button that looks like a search field. */
  icon?: ComponentProps<typeof Icon>['name'];
  /** Decoration after the label. Not read out. */
  after?: ReactNode;
};

export function Button({ label, onPress, disabled, plain, small, icon, after }: Props) {
  const p = usePalette();
  const ink = disabled ? p.mute : plain ? p.ink : p.onButton;
  return (
    <Press
      sinks={!plain}
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      style={[
        styles.button,
        plain ? styles.plain : { backgroundColor: disabled ? p.line : p.button },
        small && styles.small,
        icon && styles.withIcon,
      ]}
    >
      {icon ? <Icon name={icon} color={ink} /> : null}
      <Text style={[styles.label, (plain || small) && styles.smallLabel, { color: ink }]}>{label}</Text>
      {after}
    </Press>
  );
}

/** How far below the clock the way back reaches. */
export const BACK_REACH = 48;

/** Leads back to where the rider came from. Sits at the top of a screen, below the clock. `over`: lies on a map there. */
export function BackLink({ label, over, onPress }: { label: string; over?: boolean; onPress(): void }) {
  const p = usePalette();
  const insets = useSafeAreaInsets();
  return (
    <View style={over ? [styles.over, { top: insets.top + 4 }] : { paddingTop: insets.top + 4 }}>
      <Press
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={`Back to ${label}`}
        hitSlop={8}
        style={[styles.back, over && [styles.pill, { backgroundColor: p.bg, boxShadow: `0 1px 0 ${p.edge}` }]]}
      >
        <Icon name="chevron-left" size={24} color={p.ink} />
        <Text style={[styles.backText, { color: p.ink }]}>{label}</Text>
      </Press>
    </View>
  );
}

const styles = StyleSheet.create({
  button: { minHeight: 56, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12, paddingHorizontal: 18, borderRadius: 999 },
  plain: { minHeight: 48 },
  small: { minHeight: 44, alignSelf: 'flex-start' },
  withIcon: { justifyContent: 'flex-start', borderRadius: theme.radius },
  label: { fontSize: 19, fontWeight: '600' },
  smallLabel: { fontSize: 17 },
  // The arrow's own margin lines it up with the text below.
  back: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 2, minHeight: 44, marginLeft: -7 },
  over: { position: 'absolute', left: 16 },
  pill: { marginLeft: 0, paddingLeft: 9, paddingRight: 16, borderRadius: 22 },
  backText: { fontSize: 17, fontWeight: '600' },
});
