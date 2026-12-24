import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ActivityIndicator, Linking, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { theme, type Point } from '@transport/shared';
import { FitIcon, LocateIcon } from './MapIcons';

const NOTE_MS = 5000;

type Props = {
  me: Point | null;
  /** Looks for the phone, asking for permission if need be. */
  onLocate(): Promise<Point | null>;
  onNear(at: Point): void;
  onIsland(): void;
};

/** The map's buttons. "Near me" always shows, and says so when it cannot find the phone. */
export function MapControls({ me, onLocate, onNear, onIsland }: Props) {
  const [finding, setFinding] = useState(false);
  const [lost, setLost] = useState(false);
  const shown = useRef(true);

  useEffect(() => {
    shown.current = true;
    return () => {
      shown.current = false;
    };
  }, []);
  useEffect(() => {
    if (!lost) return;
    const id = setTimeout(() => setLost(false), NOTE_MS);
    return () => clearTimeout(id);
  }, [lost]);

  const near = async () => {
    if (me) return onNear(me);
    if (finding) return;
    setLost(false);
    setFinding(true);
    const at = await onLocate();
    if (!shown.current) return;
    setFinding(false);
    if (at) onNear(at);
    else setLost(true);
  };

  return (
    <View pointerEvents="box-none" style={styles.controls}>
      <View style={styles.row}>
        {lost && !me ? (
          <Pressable
            onPress={() => {
              if (Platform.OS !== 'web') void Linking.openSettings();
            }}
            accessibilityRole="button"
            accessibilityLiveRegion="polite"
            style={styles.note}
          >
            <Text style={styles.noteText}>Can&apos;t find you. Check that location is on in Settings.</Text>
          </Pressable>
        ) : null}
        <Control label="Near me" onPress={() => void near()}>
          {finding ? <ActivityIndicator color="#fff" /> : <LocateIcon />}
        </Control>
      </View>
      <Control label="Whole island" onPress={onIsland}><FitIcon /></Control>
    </View>
  );
}

function Control({ label, onPress, children }: { label: string; onPress(): void; children: ReactNode }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} style={styles.control}>
      {children}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  controls: { position: 'absolute', right: 12, bottom: 28, gap: 8, alignItems: 'flex-end' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  control: {
    width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 22,
    backgroundColor: theme.dark.panel,
  },
  note: { maxWidth: 230, minHeight: 44, justifyContent: 'center', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 12, backgroundColor: '#fff' },
  noteText: { color: theme.light.ink, fontSize: 13, fontWeight: '600' },
});
