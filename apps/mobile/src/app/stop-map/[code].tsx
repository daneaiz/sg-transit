import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { distanceKm, findStop, formatKm, stops } from '@transport/shared';
import { SpotMap } from '../../components/SpotPicture';
import { Icon } from '../../components/ui/Icons';
import { MapButton, MapButtons } from '../../components/ui/MapButton';
import { Press } from '../../components/ui/Press';
import { Text } from '../../components/ui/Text';
import { useDeviceLocation } from '../../hooks/useDeviceLocation';
import { usePalette } from '../../hooks/usePalette';
import { goBack } from '../../lib/goBack';
import { openSettings } from '../../lib/openSettings';

/** Where a stop is, on a map that fills the screen. */
export default function StopMapRoute() {
  const p = usePalette();
  const insets = useSafeAreaInsets();
  const { code } = useLocalSearchParams<{ code: string }>();
  const stop = findStop(stops, code);
  const { device, locate, state } = useDeviceLocation();
  const [size, setSize] = useState<{ width: number; height: number }>();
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
        <View style={styles.fill}>
          <Text accessibilityRole="header" style={[styles.title, { color: p.ink }]} numberOfLines={1}>{stop?.name ?? 'Stop not found'}</Text>
          <Text style={[styles.detail, { color: p.mute }]}>
            {`Stop ${code}${stop && device ? `, ${formatKm(distanceKm(device, stop))} from you` : ''}`}
          </Text>
        </View>
        <Press onPress={goBack} accessibilityRole="button" accessibilityLabel="Close the map" style={[styles.close, { backgroundColor: p.panel }]}>
          <Icon name="x" size={22} color={p.ink} />
        </Press>
      </View>
      <View style={styles.fill} onLayout={(e) => setSize(e.nativeEvent.layout)}>
        {SpotMap && stop && size ? (
          <>
            <SpotMap stop={stop} me={device ?? null} width={size.width} height={size.height} moves reset={reset} />
            <View style={styles.controls}>
              <MapButtons palette={p}>
                <MapButton label={off ? 'Show me and the stop. Location is off' : 'Show me and the stop'} faint={off} onPress={() => void again()}>
                  {locating ? <ActivityIndicator color={p.ink} /> : <Icon name="crosshair" color={p.ink} />}
                </MapButton>
              </MapButtons>
            </View>
          </>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, paddingBottom: 12 },
  title: { fontSize: 26, lineHeight: 32, fontWeight: '700' },
  detail: { fontSize: 16, lineHeight: 21 },
  close: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  controls: { position: 'absolute', top: 16, right: 16 },
});
