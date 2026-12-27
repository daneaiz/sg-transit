import type { ComponentProps, ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { usePalette } from '../../hooks/usePalette';
import { Icon, RouteIcon, StopSignIcon } from './Icons';
import { Text } from './Text';

const SIZE = 16;

export type HeadIcon = ComponentProps<typeof Icon>['name'] | 'stop sign' | 'route';

/** Names the part of a list below it, with an icon for what is in it, so that its rows need none. */
export function SectionHead({ title, icon, lead, end, style }: {
  title: string;
  icon?: HeadIcon;
  /** In place of an icon. */
  lead?: ReactNode;
  /** At the far end of the line. */
  end?: ReactNode;
  /** For the space around it. */
  style?: StyleProp<ViewStyle>;
}) {
  const p = usePalette();
  return (
    <View style={style}>
      <View style={styles.line}>
        {lead}
        {icon === 'stop sign' ? <StopSignIcon size={SIZE} color={p.ink} />
          : icon === 'route' ? <RouteIcon size={SIZE} color={p.ink} />
          : icon ? <Icon name={icon} size={SIZE} color={p.ink} /> : null}
        <Text accessibilityRole="header" style={[styles.title, { color: p.ink }]}>{title}</Text>
        {end}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  line: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44, paddingHorizontal: 20 },
  title: { flex: 1, fontSize: 16, lineHeight: 22, fontWeight: '600' },
});
