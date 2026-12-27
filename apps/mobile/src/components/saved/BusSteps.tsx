import { StyleSheet, View } from 'react-native';
import { usePalette } from '../../hooks/usePalette';
import { BookmarkIcon } from '../ui/Icons';
import { Text } from '../ui/Text';

const STEPS = [
  { title: 'Open a stop', text: 'Find one in Explore.' },
  { title: 'Tap the bookmark', text: 'Every bus there has one, on the right.', bookmark: true },
];

/** How to save a bus, step by step. */
export function BusSteps() {
  const p = usePalette();
  return (
    <View style={styles.steps}>
      {STEPS.map(({ title, text, bookmark }, i) => (
        <View key={title} accessible accessibilityLabel={`Step ${i + 1}: ${title}. ${text}`} style={styles.step}>
          <Text style={[styles.number, { color: p.ink }]}>{i + 1}</Text>
          <View style={styles.words}>
            <View style={styles.line}>
              <Text style={[styles.title, { color: p.ink }]}>{title}</Text>
              {bookmark ? <BookmarkIcon size={18} color={p.ink} /> : null}
            </View>
            <Text style={[styles.text, { color: p.mute }]}>{text}</Text>
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  steps: { alignSelf: 'stretch' },
  step: { flexDirection: 'row', gap: 12, paddingVertical: 7 },
  number: { minWidth: 12, fontSize: 17, fontWeight: '700' },
  words: { flex: 1 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  title: { fontSize: 17, fontWeight: '600' },
  text: { fontSize: 15 },
});
