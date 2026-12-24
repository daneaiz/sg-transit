import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { theme, type Point } from '@transport/shared';
import { openSettings } from '../../lib/openSettings';
import type { LocationState } from '../../lib/tripLocation';
import { Icon } from '../ui/Icons';
import { MapButton, MapButtons } from '../ui/MapButton';
import { Text } from '../ui/Text';

const NOTE_MS = 5000;

type Props = {
  me: Point | null;
  location: LocationState;
  /** Looks for the phone, asking for permission if need be. */
  onLocate(): Promise<Point | null>;
  onNear(at: Point): void;
  onIsland(): void;
};

/** The map's buttons. With location off, "Near me" is greyed, and a tap asks to turn it on. */
export function MapControls({ me, location, onLocate, onNear, onIsland }: Props) {
  const [finding, setFinding] = useState(false);
  const [lost, setLost] = useState(false);
  const shown = useRef(true);
  const off = location === 'ask' || location === 'denied';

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
      {lost && !me ? (
        <Pressable
          onPress={() => {
            if (off) openSettings();
          }}
          accessibilityRole="button"
          accessibilityLiveRegion="polite"
          style={styles.note}
        >
          <Text style={styles.noteText}>
            {off ? 'Turn on location to see where you are.' : "Can't find you right now. Try again."}
          </Text>
          {off ? <Text style={styles.noteAction}>Open Settings</Text> : null}
        </Pressable>
      ) : null}
      <MapButtons>
        <MapButton label={off ? 'Near me. Location is off' : 'Near me'} faint={off} onPress={() => void near()}>
          {finding ? <ActivityIndicator color={theme.map.ink} /> : <Icon name="crosshair" color={theme.map.ink} />}
        </MapButton>
        <MapButton label="Whole island" under onPress={onIsland}>
          <Icon name="maximize" size={20} color={theme.map.ink} />
        </MapButton>
      </MapButtons>
    </View>
  );
}

const l = theme.light;
const styles = StyleSheet.create({
  // Clear of the sheet's rounded top, which covers the map's last few points.
  controls: { position: 'absolute', right: 16, bottom: 28, flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  note: {
    width: 236, gap: 10, paddingHorizontal: 14, paddingVertical: 12, borderRadius: theme.radius,
    backgroundColor: l.bg, boxShadow: `0 1px 0 ${l.edge}`,
  },
  noteText: { color: l.ink, fontSize: 15, lineHeight: 20 },
  noteAction: { alignSelf: 'flex-start', color: l.ink, fontSize: 15, fontWeight: '700', borderBottomWidth: 1.5, borderBottomColor: l.ink },
});
