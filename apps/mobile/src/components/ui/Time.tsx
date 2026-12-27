import { StyleSheet } from 'react-native';
import { theme } from '@transport/shared';
import { usePalette } from '../../hooks/usePalette';
import { Text } from './Text';

/** When a bus comes: green once it is arriving, unless the time may be `old` or its stop is too far. */
export function Time({ label, strong, size, old }: { label: string; strong?: boolean; size?: 'medium' | 'big'; old?: boolean }) {
  const p = usePalette();
  const arriving = label === 'Arr' && !old;
  return (
    <Text
      style={[styles.time, { color: old ? p.mute : p.ink, fontWeight: strong && !old ? '700' : '500' }, size && styles[size], arriving && styles.arriving]}
      numberOfLines={1}
    >
      {label}
    </Text>
  );
}

const styles = StyleSheet.create({
  time: { fontSize: 16, lineHeight: 24, fontVariant: ['tabular-nums'] },
  medium: { fontSize: 18, lineHeight: 24 },
  big: { fontSize: 20, lineHeight: 28 },
  arriving: {
    paddingHorizontal: 8, borderRadius: 4, overflow: 'hidden', fontWeight: '700',
    color: theme.onArriving, backgroundColor: theme.arriving,
  },
});
