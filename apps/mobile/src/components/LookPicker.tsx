import { useEffect, useState } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { theme } from '@transport/shared';
import { usePalette } from '../hooks/usePalette';
import { lightApp } from '../lib/flavour';
import { QUICK_MS } from '../lib/motion';
import type { Look } from '../lib/settings';
import { Press } from './ui/Press';
import { Text } from './ui/Text';

const LOOKS: { key: Look; label: string; says: string }[] = [
  { key: 'phone', label: 'Auto', says: 'Auto, same as your phone' },
  { key: 'light', label: 'Light', says: 'Light' },
  { key: 'dark', label: 'Dark', says: 'Dark' },
];

/** The app in small, three ways: a tap picks one, and a ring marks it. */
export function LookPicker({ look, onChange }: { look: Look; onChange(look: Look): void }) {
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel="Look" style={styles.row}>
      {LOOKS.map(({ key, label, says }) => (
        <Choice key={key} look={key} label={label} says={says} on={key === look} onPress={() => onChange(key)} />
      ))}
    </View>
  );
}

function Choice({ look, label, says, on, onPress }: {
  look: Look; label: string; says: string; on: boolean; onPress(): void;
}) {
  const p = usePalette();
  const [ring] = useState(() => new Animated.Value(on ? 1 : 0));
  useEffect(() => {
    const run = Animated.timing(ring, { toValue: on ? 1 : 0, duration: QUICK_MS, useNativeDriver: true });
    run.start();
    return () => run.stop();
  }, [on, ring]);
  return (
    <Press
      sinks
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityLabel={says}
      accessibilityState={{ checked: on }}
      style={styles.choice}
    >
      <View>
        <View style={[styles.screen, { borderColor: p.line }]}>
          {look === 'phone' ? (
            <>
              <View style={styles.half}><View style={styles.left}><Small mode="light" /></View></View>
              <View style={styles.half}><View style={styles.right}><Small mode="dark" /></View></View>
            </>
          ) : <Small mode={look} />}
        </View>
        <Animated.View pointerEvents="none" style={[styles.ring, { borderColor: p.ink, opacity: ring }]} />
      </View>
      <Text style={[styles.label, { color: on ? p.ink : p.mute, fontWeight: on ? '700' : '500' }]}>{label}</Text>
    </Press>
  );
}

/** The Quest screen, in small: the map with its roads, the XP bar, and the sheet with its button. */
function Small({ mode }: { mode: 'light' | 'dark' }) {
  const c = theme[mode];
  const map = mode === 'dark' ? theme.mapDark : theme.map;
  const road = { backgroundColor: map.road };
  return (
    <View style={[styles.fill, { backgroundColor: map.ground }]}>
      <View style={[styles.road, road, { top: 42, transform: [{ rotate: '-14deg' }] }]} />
      <View style={[styles.road, road, { top: 30, transform: [{ rotate: '64deg' }] }]} />
      <View style={[styles.lit, { borderColor: map.edge }]} />
      <View style={[styles.top, { backgroundColor: c.bg }]}>
        <View style={[styles.words, { backgroundColor: c.mute }]} />
      </View>
      <View style={[styles.sheet, { backgroundColor: c.bg }]}>
        <View style={[styles.button, { backgroundColor: c.button }]} />
        <View style={[styles.words, { backgroundColor: c.line }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 16 },
  choice: { flex: 1, gap: 10 },
  screen: { height: 112, flexDirection: 'row', borderWidth: 1, borderRadius: 12, overflow: 'hidden' },
  ring: { position: 'absolute', top: -4, right: -4, bottom: -4, left: -4, borderWidth: 2.5, borderRadius: 16 },
  label: { fontSize: 16, textAlign: 'center' },
  fill: { flex: 1, overflow: 'hidden' },
  // Auto: each half of the screen shows its own side of a whole one.
  half: { width: '50%', height: '100%', overflow: 'hidden' },
  left: { position: 'absolute', top: 0, bottom: 0, left: 0, width: '200%' },
  right: { position: 'absolute', top: 0, bottom: 0, right: 0, width: '200%' },
  road: { position: 'absolute', left: -30, right: -30, height: 6 },
  lit: {
    position: 'absolute', left: '26%', top: 44, width: 11, height: 11, borderRadius: 6, borderWidth: 2,
    backgroundColor: lightApp ? '#ffffff' : theme.accent,
  },
  top: { position: 'absolute', top: 8, left: 8, right: 8, height: 14, justifyContent: 'center', paddingLeft: 6, borderRadius: 4 },
  sheet: {
    position: 'absolute', left: 0, right: 0, bottom: 0, height: 38, gap: 6, paddingTop: 8, paddingHorizontal: 8,
    borderTopLeftRadius: 8, borderTopRightRadius: 8,
  },
  button: { height: 12, borderRadius: 3 },
  words: { width: '45%', height: 4, borderRadius: 2 },
});
