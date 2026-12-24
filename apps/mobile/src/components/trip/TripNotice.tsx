import { StyleSheet, View } from 'react-native';
import { theme } from '@transport/shared';
import { usePalette } from '../../hooks/usePalette';
import { Button } from '../ui/Button';
import { Text } from '../ui/Text';

/** Something the rider should know during a trip, above its buttons. */
export function TripNotice({ title, message, action, onPress }: {
  title?: string; message: string; action?: string; onPress?(): void;
}) {
  const p = usePalette();
  return (
    <View accessibilityLiveRegion="polite" style={[styles.box, { backgroundColor: p.panel }]}>
      <View style={styles.words}>
        {title ? <Text accessibilityRole="header" style={[styles.title, { color: p.ink }]}>{title}</Text> : null}
        <Text style={[styles.message, { color: p.ink }]}>{message}</Text>
      </View>
      {action && onPress ? <Button small label={action} onPress={onPress} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { marginBottom: 12, padding: 14, borderRadius: theme.radius, gap: 12 },
  words: { gap: 2 },
  title: { fontSize: 17, fontWeight: '700' },
  message: { fontSize: 15, lineHeight: 20 },
});
