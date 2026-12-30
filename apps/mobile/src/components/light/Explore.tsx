import { router } from 'expo-router';
import { useRef, useState, type ComponentType } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { inSingapore, theme, type Point } from '@transport/shared';
import { useDeviceLocation } from '../../hooks/useDeviceLocation';
import { useLastPlace } from '../../hooks/useLastPlace';
import { useMapLook } from '../../hooks/useMapLook';
import { usePalette } from '../../hooks/usePalette';
import { inExpoGo } from '../../lib/expoGo';
import { isRough } from '../../lib/locationCheck';
import { closestStop } from '../../lib/nearMiddle';
import { openSettings } from '../../lib/openSettings';
import { AlertBanner } from '../AlertBanner';
import { NoticeBanner } from '../NoticeBanner';
import { Button } from '../ui/Button';
import { BookmarkIcon, Icon, StopSignIcon } from '../ui/Icons';
import { MapButton, MapButtons } from '../ui/MapButton';
import { Press } from '../ui/Press';
import { CARD, LiveCard } from './LiveCard';
import type { LiveMapProps, LiveMapRef } from './LiveMap';

const LiveMap: ComponentType<LiveMapProps> | null = inExpoGo
  ? null
  : // eslint-disable-next-line @typescript-eslint/no-require-imports
    require('./LiveMap').default;

const LOOK = { title: 'Drag the map around', text: 'The stop closest to the middle shows up here.' };
const LOST = { title: 'No stops around here', text: 'Drag back to dry land, or tap the button above to find yourself.' };

/** What the light app opens on: a map to look around on, the stop in its middle with its buses, and the ways to plan a trip and to what is saved. */
export function Explore({ onPlan }: { onPlan(): void }) {
  const p = usePalette();
  const insets = useSafeAreaInsets();
  const { colors } = useMapLook();
  const { device, locate, state } = useDeviceLocation();
  const last = useLastPlace();
  const map = useRef<LiveMapRef>(null);
  const [code, setCode] = useState<string | null>(null);
  const [hadOne, setHadOne] = useState(false);
  if (code !== null && !hadOne) setHadOne(true);
  const [locating, setLocating] = useState(false);

  const me: Point | null = device && inSingapore(device) ? device : null;
  const off = state === 'ask' || state === 'denied';
  const near = async () => {
    if (locating) return;
    if (state === 'denied') return openSettings();
    setLocating(true);
    const at = (await locate(true)) ?? me;
    setLocating(false);
    if (at && inSingapore(at)) map.current?.goTo(at);
  };

  const below = Math.max(insets.bottom, ABOVE);
  const [foot, setFoot] = useState(CARD + 1 + ABOVE + BUTTON + below);
  // Which stop is nearest is a guess while the rider's place is.
  const nearest = me !== null && device && !isRough(device.accuracy) ? closestStop(me)?.code : undefined;
  // Still looking for the rider, unless they cannot be found.
  const looking = !off && device === undefined;
  const top = insets.top + 8;

  return (
    <View style={[styles.fill, { backgroundColor: colors.ground }]}>
      {LiveMap && (me || last !== undefined) ? (
        <LiveMap ref={map} code={code} onPick={setCode} me={me} start={last ?? null} foot={foot} northTop={top + 2 * ROUND + 10} />
      ) : null}
      <View pointerEvents="box-none" style={[styles.notices, { top }]}>
        <AlertBanner />
        <NoticeBanner />
      </View>
      <View style={[styles.corner, { top }]}>
        <MapButtons palette={p}>
          <MapButton label="Find a bus stop" onPress={() => router.push('/find-stop')}><StopSignIcon color={p.ink} /></MapButton>
          <MapButton under label="Settings" onPress={() => router.push('/settings')}><Icon name="settings" size={21} color={p.ink} /></MapButton>
        </MapButtons>
      </View>
      <View style={[styles.corner, { bottom: foot + GAP }]}>
        <MapButtons palette={p}>
          <MapButton label={off ? 'Near me. Location is off' : 'Near me'} faint={off} onPress={() => void near()}>
            {locating ? <ActivityIndicator color={p.ink} /> : <Icon name="crosshair" color={p.ink} />}
          </MapButton>
        </MapButtons>
      </View>
      <View style={[styles.foot, { backgroundColor: p.bg }]} onLayout={(e) => setFoot(Math.round(e.nativeEvent.layout.height))}>
        <LiveCard code={code} me={me} nearest={code !== null && code === nearest} hint={hadOne ? LOST : looking ? null : LOOK} />
        <View style={[styles.row, { paddingBottom: below, borderTopColor: p.line }]}>
          <View style={styles.fill}><Button icon="search" label="Where to?" onPress={onPlan} /></View>
          <Press
            sinks
            onPress={() => router.push('/saved' as '/settings')}
            accessibilityRole="button"
            accessibilityLabel="Saved"
            style={[styles.saved, { backgroundColor: p.panel }]}
          >
            <BookmarkIcon size={24} color={p.ink} />
          </Press>
        </View>
      </View>
    </View>
  );
}

const GAP = 12;
const BUTTON = 56;
/** The room over the two buttons at the foot. */
const ABOVE = 14;
/** A round button of the map. */
const ROUND = 44;

const styles = StyleSheet.create({
  fill: { flex: 1 },
  // Clear of the buttons beside them.
  notices: { position: 'absolute', left: 12, right: 16 + ROUND + GAP },
  corner: { position: 'absolute', right: 16 },
  foot: { position: 'absolute', left: 0, right: 0, bottom: 0, borderTopLeftRadius: 16, borderTopRightRadius: 16, overflow: 'hidden' },
  row: { flexDirection: 'row', gap: 10, borderTopWidth: 1, paddingHorizontal: 16, paddingTop: ABOVE },
  saved: { width: BUTTON, height: BUTTON, borderRadius: theme.radius, alignItems: 'center', justifyContent: 'center' },
});
