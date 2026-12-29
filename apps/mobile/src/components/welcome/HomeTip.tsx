import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { useMode } from '../../hooks/useSettings';
import { usePalette } from '../../hooks/usePalette';
import { Reveal } from '../ui/Appear';
import { Press } from '../ui/Press';
import { Text } from '../ui/Text';
import { Nyala } from './Nyala';

const CAT = 62;
const LEFT = 12;
/** Where the words start, clear of him. */
export const TIP_LEFT = 84;
/** The map's buttons, on the right. */
const BUTTONS = 72;

/** Nyala on the edge of the sheet, saying where to begin, or what is missing with location off. A tap sends him off. */
export function HomeTip({ shown, off, bottom, onClose }: { shown: boolean; off: boolean; /** Where the sheet begins. */ bottom: number; onClose(): void }) {
  const p = usePalette();
  const mode = useMode();
  const { width } = useWindowDimensions();
  const text = off ? 'No location, so your stops stay dark. Buses and trips still work.' : 'Pick somewhere to go. You’ll light the stops on the way.';
  return (
    <Reveal pointerEvents="box-none" style={[styles.place, { bottom }]}>{shown ? (
      <Press onPress={onClose} accessibilityRole="button" accessibilityLabel={`Nyala the cat says: ${text}`} accessibilityHint="Closes this" style={styles.tip}>
        <Nyala size={CAT} mood={off ? 'sad' : 'happy'} dark={mode === 'dark'} />
        <View style={[styles.bubble, { maxWidth: Math.min(220, width - TIP_LEFT - BUTTONS), backgroundColor: p.button }]}>
          <View style={[styles.arrow, { backgroundColor: p.button }]} />
          <Text style={[styles.text, { color: p.onButton }]}>{text}</Text>
        </View>
      </Press>
    ) : null}</Reveal>
  );
}

const styles = StyleSheet.create({
  place: { position: 'absolute', left: LEFT },
  tip: { flexDirection: 'row', alignItems: 'flex-end', gap: TIP_LEFT - LEFT - CAT },
  bubble: { marginBottom: 34, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 12 },
  arrow: { position: 'absolute', left: -4, bottom: 13, width: 10, height: 10, transform: [{ rotate: '45deg' }] },
  text: { fontSize: 16, lineHeight: 21, fontWeight: '500' },
});
