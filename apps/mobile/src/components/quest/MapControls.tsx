import type { CameraRef } from '@maplibre/maplibre-react-native';
import { useEffect, useRef, useState, type Ref, type RefObject } from 'react';
import { ActivityIndicator, Animated, StyleSheet, View } from 'react-native';
import { theme, type Point } from '@transport/shared';
import { openSettings } from '../../lib/openSettings';
import { usePalette } from '../../hooks/usePalette';
import type { LocationState } from '../../lib/tripLocation';
import { MOVE_MS, SETTLE } from '../../lib/motion';
import { Reveal } from '../ui/Appear';
import { Icon } from '../ui/Icons';
import { MapButton, MapButtons } from '../ui/MapButton';
import { MapCredit } from '../ui/MapCredit';
import { NorthButton, type NorthRef } from '../ui/NorthButton';
import { Press } from '../ui/Press';
import { Text } from '../ui/Text';

const NOTE_MS = 5000;

type Props = {
  camera: RefObject<CameraRef | null>;
  /** Told of each move of the map. */
  north: Ref<NorthRef>;
  me: Point | null;
  location: LocationState;
  /** Looks for the phone, asking for permission if need be. */
  onLocate(): Promise<Point | null>;
  onNear(at: Point): void;
  onIsland(): void;
  /** How far in the map's credit starts, when something is in its place. */
  creditLeft?: number;
};

/** The map's buttons. With location off, "Near me" is greyed, and a bar below says how to turn it on. */
export function MapControls({ camera, north, me, location, onLocate, onNear, onIsland, creditLeft }: Props) {
  const p = usePalette();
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

  const note = off ? 'See nearby stops and side quests' : lost && !me ? "Can't find you right now. Try again." : null;
  const barred = note !== null;
  const [up] = useState(() => new Animated.Value(barred ? 1 : 0));
  useEffect(() => {
    Animated.timing(up, { toValue: barred ? 1 : 0, duration: MOVE_MS, easing: SETTLE, useNativeDriver: true }).start();
  }, [up, barred]);
  const translateY = up.interpolate({ inputRange: [0, 1], outputRange: [0, -BAR - 4] });
  return (
    <>
      {/* Moves up to make way for the bar. */}
      <Animated.View pointerEvents="box-none" style={[StyleSheet.absoluteFill, { transform: [{ translateY }] }]}>
      <MapCredit bottom={SHEET + 6} left={creditLeft} />
      <View pointerEvents="box-none" style={styles.controls}>
        <NorthButton ref={north} camera={camera} style={styles.north} />
        <MapButtons palette={p}>
          <MapButton label={off ? 'Near me. Location is off' : 'Near me'} faint={off} onPress={() => void near()}>
            {finding ? <ActivityIndicator color={p.ink} /> : <Icon name="crosshair" color={p.ink} />}
          </MapButton>
          <MapButton label="Whole island" under onPress={onIsland}>
            <Icon name="maximize" size={20} color={p.ink} />
          </MapButton>
        </MapButtons>
      </View>
      </Animated.View>
      <Reveal from={BAR} style={styles.barPlace}>{note ? (
        <View accessibilityLiveRegion="polite" style={styles.bar}>
          <Text style={styles.note} numberOfLines={1} adjustsFontSizeToFit>{note}</Text>
          {off ? (
            <Press
              onPress={() => void near()}
              accessibilityRole="button"
              style={styles.action}
            >
              <Text style={styles.actionText}>Turn on location</Text>
            </Press>
          ) : null}
        </View>
      ) : null}</Reveal>
    </>
  );
}

/** How far the sheet below, with its rounded top, covers the map. */
export const SHEET = 16;
/** What shows of the bar above the sheet. */
export const BAR = 48;

const l = theme.light;
const styles = StyleSheet.create({
  controls: { position: 'absolute', right: 16, bottom: SHEET + 12 },
  north: { marginBottom: 10 },
  barPlace: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  // Edge to edge, and on behind the sheet's rounded top.
  bar: {
    height: BAR + SHEET, paddingHorizontal: 16, paddingBottom: SHEET,
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12,
    borderTopLeftRadius: 16, borderTopRightRadius: 16, backgroundColor: l.mute,
  },
  note: { flexShrink: 1, color: '#ffffff', fontSize: 15, lineHeight: 20 },
  action: { minHeight: 44, justifyContent: 'center' },
  actionText: { color: '#ffffff', fontSize: 15, fontWeight: '700' },
});
