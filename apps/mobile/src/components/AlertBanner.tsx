import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { theme } from '@transport/shared';
import { useAlerts } from '../hooks/useAlerts';
import { usePalette } from '../hooks/usePalette';
import { lineCodeFromDataMall } from '../lib/stopView';
import { Fold } from './ui/Fold';
import { LineTag } from './ui/Plate';
import { Text } from './ui/Text';

/** Says when trains are disrupted. Nothing otherwise. */
export function AlertBanner({ style }: { style?: StyleProp<ViewStyle> }) {
  const alerts = useAlerts();
  const p = usePalette();
  if (!alerts || alerts.status === 'normal') return <Fold>{null}</Fold>;
  return (
    <Fold><View style={[styles.box, { backgroundColor: p.card }, style]}>
      <View style={styles.top}>
        {alerts.lines.map((l) => <LineTag key={l} line={lineCodeFromDataMall(l)} />)}
        <Text style={[styles.title, { color: p.ink }]}>Train disruption</Text>
      </View>
      <Text style={[styles.message, { color: p.ink }]}>{alerts.message}</Text>
    </View></Fold>
  );
}

const styles = StyleSheet.create({
  box: { marginBottom: 14, padding: 14, borderRadius: 10, borderWidth: 2, borderColor: theme.alert, gap: 8 },
  top: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  title: { fontSize: 17, fontWeight: '600' },
  message: { fontSize: 15, lineHeight: 20 },
});
