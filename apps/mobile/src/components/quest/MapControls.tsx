import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { theme, type Point } from '@transport/shared';
import { openSettings } from '../../lib/openSettings';
import type { LocationState } from '../../lib/tripLocation';
import { Icon } from '../ui/Icons';
import { MapButton, MapButtons } from '../ui/MapButton';
import { MapCredit } from '../ui/MapCredit';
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

/** The map's buttons. With location off, "Near me" is greyed, and a bar below says how to turn it on. */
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
    if (location === 'denied') return openSettings();
    if (finding) return;
    setLost(false);
    setFinding(true);
    const at = await onLocate();
    if (!shown.current) return;
    setFinding(false);
    if (at) onNear(at);
    else setLost(true);
  };

  const note = off ? 'Turn on location to see where you are.' : lost && !me ? "Can't find you right now. Try again." : null;
  const lift = note ? BAR : 0;
  return (
    <>
      <MapCredit bottom={SHEET + 6 + lift} />
      <View pointerEvents="box-none" style={[styles.controls, { bottom: (note ? SHEET + 16 : SHEET + 12) + lift }]}>
        <MapButtons>
          <MapButton label={off ? 'Near me. Location is off' : 'Near me'} faint={off} onPress={() => void near()}>
            {finding ? <ActivityIndicator color={theme.map.ink} /> : <Icon name="crosshair" color={theme.map.ink} />}
          </MapButton>
          <MapButton label="Whole island" under onPress={onIsland}>
            <Icon name="maximize" size={20} color={theme.map.ink} />
          </MapButton>
        </MapButtons>
      </View>
      {note ? (
        <View accessibilityLiveRegion="polite" style={styles.bar}>
          <Text style={styles.note} numberOfLines={1} adjustsFontSizeToFit>{note}</Text>
          {off ? (
            <Pressable
              onPress={() => void near()}
              accessibilityRole="button"
              style={styles.action}
            >
              <Text style={styles.actionText}>{location === 'ask' ? 'Allow' : 'Open Settings'}</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </>
  );
}

/** How far the sheet below, with its rounded top, covers the map. */
const SHEET = 16;
/** What shows of the bar above the sheet. */
const BAR = 48;

const l = theme.light;
const styles = StyleSheet.create({
  controls: { position: 'absolute', right: 16 },
  // Edge to edge, and on behind the sheet's rounded top.
  bar: {
    position: 'absolute', left: 0, right: 0, bottom: 0, height: BAR + SHEET, paddingHorizontal: 16, paddingBottom: SHEET,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12,
    borderTopLeftRadius: 16, borderTopRightRadius: 16, backgroundColor: l.mute,
  },
  note: { flexShrink: 1, color: '#ffffff', fontSize: 15, lineHeight: 20 },
  action: { minHeight: 44, justifyContent: 'center' },
  actionText: { color: '#ffffff', fontSize: 15, fontWeight: '700' },
});
