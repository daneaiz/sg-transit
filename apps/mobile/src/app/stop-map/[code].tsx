import { useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { distanceKm, findStop, formatKm, ridePlan, stops } from '@transport/shared';
import { NextBuses } from '../../components/NextBuses';
import { PlacesDrawer, usePlacesHeight } from '../../components/PlacesDrawer';
import { SpotMap } from '../../components/SpotPicture';
import { Reveal } from '../../components/ui/Appear';
import { Icon } from '../../components/ui/Icons';
import { MapButton, MapButtons } from '../../components/ui/MapButton';
import { Plate } from '../../components/ui/Plate';
import { Press } from '../../components/ui/Press';
import { Text } from '../../components/ui/Text';
import { useDeviceLocation } from '../../hooks/useDeviceLocation';
import { useNextBus } from '../../hooks/useNextBus';
import { usePalette } from '../../hooks/usePalette';
import { goBack } from '../../lib/goBack';
import { openSettings } from '../../lib/openSettings';
import { DRAWER } from '../../lib/stopDrawer';

const ROUGH = 'Bus location is a rough guess.';
const GONE = 'Grey bus just left.';

/**
 * Where a stop is, on a map that fills the screen. With what its buses go past in a drawer over its foot.
 * With a service, about that bus: where it goes, when it comes and where it is.
 */
export default function StopMapRoute() {
  const p = usePalette();
  const insets = useSafeAreaInsets();
  const { code, service, to } = useLocalSearchParams<{ code: string; service?: string; to?: string }>();
  const stop = findStop(stops, code);
  const next = useNextBus(code, service, to);
  const { place, turn, left } = next;
  const gone = !!left?.at;
  const towards = useMemo(() => (service === undefined ? undefined : ridePlan(service, code, to)?.legs[0].towards), [service, code, to]);
  const name = stop?.name ?? 'Stop not found';
  const all = place ? 'Show me, the stop and the bus' : 'Show me and the stop';
  const { device, locate, state } = useDeviceLocation();
  const [room, setRoom] = useState(0);
  const [size, setSize] = useState<{ width: number; height: number }>();
  const places = usePlacesHeight();
  // The map runs on behind the round corners of the drawer, and no further.
  const foot = service === undefined ? DRAWER.radius : 0;
  const [reset, setReset] = useState(0);
  const [locating, setLocating] = useState(false);
  const off = state === 'ask' || state === 'denied';
  const again = async () => {
    if (locating) return;
    if (!device && state === 'denied') return openSettings();
    setLocating(true);
    await locate(true);
    setLocating(false);
    setReset((n) => n + 1);
  };
  return (
    <View style={[styles.fill, { backgroundColor: p.bg }]}>
      <View style={[styles.top, { paddingTop: insets.top + 12 }]}>
        {service === undefined ? null : <Plate size="big" label={service} />}
        <View style={styles.fill}>
          <Text accessibilityRole="header" style={[styles.title, service !== undefined && styles.towards, { color: p.ink }]} numberOfLines={service === undefined ? 1 : 2}>
            {service === undefined ? name : towards ? `to ${towards}` : `Bus ${service}`}
          </Text>
          <Text style={[styles.detail, { color: p.mute }]} numberOfLines={2}>
            {service !== undefined ? `from ${name}` : `Stop ${code}${stop && device ? `, ${formatKm(distanceKm(device, stop))} from you` : ''}`}
          </Text>
        </View>
        <Press onPress={goBack} accessibilityRole="button" accessibilityLabel="Close the map" style={[styles.close, { backgroundColor: p.panel }]}>
          <Icon name="x" size={22} color={p.ink} />
        </Press>
      </View>
      {service === undefined ? null : <View style={styles.times}><NextBuses {...next} /></View>}
      <View style={styles.fill} onLayout={(e) => setRoom(e.nativeEvent.layout.height)}>
        <View style={[styles.fill, service === undefined && { marginBottom: places - foot }]} onLayout={(e) => setSize(e.nativeEvent.layout)}>
          {SpotMap && stop && size ? (
            <>
              <SpotMap stop={stop} me={device ?? null} bus={service === undefined ? undefined : { service, at: place, to, turn, left }} width={size.width} height={size.height} foot={foot} moves reset={reset} />
              <View style={styles.controls}>
                <MapButtons palette={p}>
                  <MapButton label={off ? `${all}. Location is off` : all} faint={off} onPress={() => void again()}>
                    {locating ? <ActivityIndicator color={p.ink} /> : <Icon name="crosshair" color={p.ink} />}
                  </MapButton>
                </MapButtons>
              </View>
            </>
          ) : null}
        </View>
        {service === undefined && stop ? <PlacesDrawer stop={code} room={room} /> : null}
      </View>
      {service === undefined ? null : (
        <View style={[styles.note, { paddingBottom: insets.bottom + 4 }]}>
          <Reveal from={0}>{place || gone ? <Text style={[styles.noteText, { color: p.mute }]}>{ROUGH}</Text> : null}</Reveal>
          <Reveal from={0}>{gone ? <Text style={[styles.noteText, { color: p.mute }]}>{GONE}</Text> : null}</Reveal>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, paddingBottom: 12 },
  title: { fontSize: 26, lineHeight: 32, fontWeight: '700' },
  towards: { fontSize: 22, lineHeight: 28 },
  detail: { fontSize: 16, lineHeight: 21 },
  times: { paddingHorizontal: 20 },
  close: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  // As tall without its words, so the map keeps its size.
  note: { flexDirection: 'row', gap: 5, minHeight: 44, paddingHorizontal: 20, paddingTop: 11 },
  noteText: { fontSize: 14, lineHeight: 19 },
  controls: { position: 'absolute', top: 16, right: 16 },
});
