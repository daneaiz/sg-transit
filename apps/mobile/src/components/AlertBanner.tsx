import { StyleSheet, Text, View, useColorScheme } from 'react-native';
import { lineColor, theme } from '@transport/shared';
import { useAlerts } from '../hooks/useAlerts';
import { lineCodeFromDataMall } from '../lib/stopView';

export function AlertBanner() {
  const alerts = useAlerts();
  const p = useColorScheme() === 'dark' ? theme.dark : theme.light;
  if (!alerts || alerts.status === 'normal') return null;
  return (
    <View style={[styles.box, { backgroundColor: p.panel, borderColor: theme.alert }]}>
      <View style={styles.badges}>
        {alerts.lines.map((l) => {
          const code = lineCodeFromDataMall(l);
          return (
            <View key={l} style={[styles.badge, { backgroundColor: lineColor(code) }]}>
              <Text style={styles.badgeText}>{code}</Text>
            </View>
          );
        })}
      </View>
      <Text style={{ color: p.ink }}>{alerts.message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { margin: 12, padding: 12, borderRadius: theme.radius, borderWidth: 1, gap: 8 },
  badges: { flexDirection: 'row', gap: 6, flexWrap: 'wrap' },
  badge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: theme.radius },
  badgeText: { color: '#fff', fontWeight: '700' },
});
