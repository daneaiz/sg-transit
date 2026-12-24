import { StyleSheet, Text, View } from 'react-native';

/** An emoji, on a round ground if given one. In the phone's own font, and always the size asked for, to fit its circle. */
export function Emoji({ emoji, size, ground }: { emoji: string; /** The circle's. */ size: number; ground?: string }) {
  const fontSize = Math.round(size * 0.57);
  return (
    <View style={[styles.circle, { width: size, height: size, borderRadius: size / 2, backgroundColor: ground }]}>
      <Text allowFontScaling={false} style={{ fontSize, lineHeight: Math.round(fontSize * 1.25) }}>{emoji}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  circle: { alignItems: 'center', justifyContent: 'center' },
});
