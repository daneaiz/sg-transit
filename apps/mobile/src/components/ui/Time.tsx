import { StyleSheet } from 'react-native';
import { theme } from '@transport/shared';
import { usePalette } from '../../hooks/usePalette';
import { Text } from './Text';

/** When a bus comes: green once it is arriving, unless the time may be `old`. */
export function Time({ label, strong, big, old }: { label: string; strong?: boolean; big?: boolean; old?: boolean }) {
  const p = usePalette();
  const arriving = label === 'Arr' && !old;
  return (
    <Text
      style={[styles.time, { color: old ? p.mute : p.ink, fontWeight: strong && !old ? '700' : '500' }, big && styles.big, arriving && styles.arriving]}
      numberOfLines={1}
    >
      {label}
    </Text>
  );
}

const styles = StyleSheet.create({
  time: { fontSize: 16, lineHeight: 24, fontVariant: ['tabular-nums'] },
  big: { fontSize: 20, lineHeight: 28 },
  arriving: {
    paddingHorizontal: 8, borderRadius: 4, overflow: 'hidden', fontWeight: '700',
    color: theme.onArriving, backgroundColor: theme.arriving,
  },
});
