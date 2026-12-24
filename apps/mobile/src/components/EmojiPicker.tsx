import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { chooseEmoji, useEmoji } from '../hooks/useEmoji';
import { usePalette } from '../hooks/usePalette';
import { EMOJIS } from '../lib/emoji';
import { tick } from '../lib/haptics';
import { Drawer } from './ui/Drawer';
import { Emoji } from './ui/Emoji';
import { Press } from './ui/Press';
import { Text } from './ui/Text';

const SIZE = 54;

/** The drawer to choose the emoji to go by. A tap sets it and closes. Mounted only while open. */
export function EmojiPicker({ onClose }: { onClose(): void }) {
  const p = usePalette();
  const mine = useEmoji();
  const [closing, setClosing] = useState(false);
  return (
    <Drawer
      name="emojis"
      closing={closing}
      onClose={onClose}
      top={<Text accessibilityRole="header" style={[styles.title, { color: p.ink }]}>Choose your emoji</Text>}
    >
      <ScrollView style={styles.scroll} contentContainerStyle={styles.grid}>
        {EMOJIS.map(({ emoji, name }) => (
          <View key={emoji} style={styles.cell}>
            <Press
              sinks
              onPress={() => {
                chooseEmoji(emoji);
                tick();
                setClosing(true);
              }}
              accessibilityRole="button"
              accessibilityLabel={name}
              accessibilityState={{ selected: emoji === mine }}
              style={[styles.choice, emoji === mine && { borderColor: p.ink, backgroundColor: p.panel }]}
            >
              <Emoji emoji={emoji} size={SIZE - 6} />
            </Press>
          </View>
        ))}
      </ScrollView>
    </Drawer>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 26, lineHeight: 32, fontWeight: '700' },
  scroll: { flexGrow: 0 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 8, paddingHorizontal: 12, paddingBottom: 8 },
  cell: { width: '16.66%', alignItems: 'center' },
  choice: { width: SIZE, height: SIZE, borderRadius: SIZE / 2, borderWidth: 3, borderColor: 'transparent' },
});
