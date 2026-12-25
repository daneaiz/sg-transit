import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { hideNotice, useNotice } from '../hooks/useNotice';
import { useNow } from '../hooks/useNow';
import { usePalette } from '../hooks/usePalette';
import { Fold } from './ui/Fold';
import { Icon } from './ui/Icons';
import { Press } from './ui/Press';
import { Text } from './ui/Text';

/** Says that bus times may be missing, before and during maintenance by LTA. The rider can hide it. */
export function NoticeBanner({ onPage, style }: {
  /** Lies on the grey page rather than on white. */
  onPage?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const p = usePalette();
  const notice = useNotice(useNow());
  if (!notice || notice.hidden) return <Fold>{null}</Fold>;
  return (
    <Fold><View style={[styles.box, onPage ? { backgroundColor: p.card, boxShadow: `0 1px 0 ${p.edge}` } : { backgroundColor: p.panel }, style]}>
      <View style={styles.icon}><Icon name="info" size={20} color={p.mute} /></View>
      <View accessible style={styles.words}>
        <Text style={[styles.title, { color: p.ink }]}>{notice.title}</Text>
        <Text style={[styles.text, { color: p.mute }]}>{notice.text}</Text>
      </View>
      <Press onPress={() => hideNotice(notice.id)} accessibilityRole="button" accessibilityLabel="Hide this notice" style={styles.hide}>
        <Icon name="x" size={18} color={p.mute} />
      </Press>
    </View></Fold>
  );
}

const styles = StyleSheet.create({
  box: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, marginBottom: 14, paddingLeft: 14, borderRadius: 10 },
  icon: { marginTop: 13 },
  words: { flex: 1, paddingVertical: 12, gap: 2 },
  title: { fontSize: 16, lineHeight: 21, fontWeight: '700' },
  text: { fontSize: 15, lineHeight: 20 },
  hide: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
});
