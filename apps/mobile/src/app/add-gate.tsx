import { useLocalSearchParams } from 'expo-router';
import { useRef, useState, type ComponentType } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { inSingapore, type Point } from '@transport/shared';
import type { GateMapProps, GateMapRef } from '../components/GateMap';
import { BackLink, Button } from '../components/ui/Button';
import { Fold } from '../components/ui/Fold';
import { LoadingDots } from '../components/ui/Loading';
import { Text } from '../components/ui/Text';
import { useDeviceLocation } from '../hooks/useDeviceLocation';
import { addGate } from '../hooks/useGates';
import { usePalette } from '../hooks/usePalette';
import { inExpoGo } from '../lib/expoGo';
import { GATE_ZOOM } from '../lib/gates';
import { goBack } from '../lib/goBack';
import { isRough } from '../lib/locationCheck';

const GateMap: ComponentType<GateMapProps> | null = inExpoGo
  ? null
  : // eslint-disable-next-line @typescript-eslint/no-require-imports
    require('../components/GateMap').default;

/** How far the panel lies over the map. */
const LAP = 16;

/** Puts a shortcut on the map. Opens at lat, lng when given, else where the phone is. */
export default function AddGateRoute() {
  const p = usePalette();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ lat?: string; lng?: string }>();
  const [given] = useState((): Point | null => {
    const at = { lat: Number(params.lat), lng: Number(params.lng) };
    return inSingapore(at) ? at : null;
  });
  const { device, locate } = useDeviceLocation();
  const here = device && inSingapore(device) ? device : null;
  const map = useRef<GateMapRef>(null);
  const [spot, setSpot] = useState<{ at: Point; zoom: number } | null>(null);
  const [busy, setBusy] = useState<'saving' | 'finding' | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const close = spot !== null && spot.zoom >= GATE_ZOOM && inSingapore(spot.at);

  const save = async () => {
    if (!spot || busy) return;
    setBusy('saving');
    setProblem(null);
    if (await addGate(spot.at)) return goBack();
    setBusy(null);
    setProblem("Couldn't save the shortcut. Try again.");
  };
  const standing = async () => {
    if (busy) return;
    setBusy('finding');
    setProblem(null);
    const quick = await locate(true);
    setBusy(null);
    // The one looked up just now is quick, not close.
    const at = quick && here && here.accuracy < quick.accuracy ? here : quick;
    if (!at || !inSingapore(at)) return setProblem("Couldn't find your phone. Move the map instead.");
    map.current?.goTo(at);
    if (isRough(at.accuracy)) setProblem("Your phone isn't sure of this spot. Move the map to fix it.");
  };

  return (
    <View style={[styles.fill, { backgroundColor: p.bg }]}>
      <View style={styles.fill}>
        {GateMap ? <GateMap ref={map} start={given ?? here} me={here} foot={LAP} onRest={(at, zoom) => setSpot({ at, zoom })} /> : null}
        <BackLink over label="Back" onPress={goBack} />
      </View>
      <View style={[styles.panel, { backgroundColor: p.bg, paddingBottom: insets.bottom + 10 }]}>
        <Text accessibilityRole="header" style={[styles.title, { color: p.ink }]}>Where do you cut through?</Text>
        <Text style={[styles.text, { color: p.mute }]}>Move the map until the pin sits on the spot.</Text>
        <Fold>{problem ? <Text accessibilityLiveRegion="polite" style={[styles.problem, { color: p.ink }]}>{problem}</Text> : null}</Fold>
        <View style={styles.buttons}>
          <Button
            label={busy === 'saving' ? 'Saving' : spot && !close ? 'Zoom in to save' : 'Save shortcut'}
            disabled={!close || busy === 'saving'}
            after={busy === 'saving' ? <LoadingDots color={p.mute} /> : null}
            onPress={() => void save()}
          />
          <Button
            plain
            label={busy === 'finding' ? 'Finding you' : 'I’m standing there now'}
            disabled={busy !== null}
            after={busy === 'finding' ? <LoadingDots color={p.mute} /> : null}
            onPress={() => void standing()}
          />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  panel: { marginTop: -LAP, paddingTop: 22, paddingHorizontal: 20, borderTopLeftRadius: LAP, borderTopRightRadius: LAP },
  title: { fontSize: 26, lineHeight: 31, fontWeight: '700' },
  text: { marginTop: 6, fontSize: 17 },
  problem: { paddingTop: 10, fontSize: 16, fontWeight: '600' },
  buttons: { marginTop: 18, gap: 4 },
});
