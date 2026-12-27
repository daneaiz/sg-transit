import { router } from 'expo-router';
import type { ComponentType } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { BusStop } from '@transport/shared';
import { useDeviceLocation } from '../hooks/useDeviceLocation';
import { usePalette } from '../hooks/usePalette';
import { inExpoGo } from '../lib/expoGo';
import type { SpotMapProps } from './SpotMap';
import { BACK_REACH } from './ui/Button';
import { Icon } from './ui/Icons';
import { Press } from './ui/Press';

/** null in Expo Go, which cannot show it. */
export const SpotMap: ComponentType<SpotMapProps> | null = inExpoGo
  ? null
  : // eslint-disable-next-line @typescript-eslint/no-require-imports
    require('./SpotMap').default;

/** How tall it is below the clock, and at most how much of the screen it takes. */
const SIZE = { height: 150, share: 0.25 };

/** Where a stop is, across the top of its screen. A tap opens the map in full. */
export function SpotPicture({ stop }: { stop: BusStop }) {
  const p = usePalette();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const { device } = useDeviceLocation();
  const tall = Math.round(Math.min(insets.top + SIZE.height, height * SIZE.share));
  if (!SpotMap) return null;
  return (
    <View style={{ height: tall }}>
      <SpotMap stop={stop} me={device ?? null} width={width} height={tall} top={insets.top} />
      <Press
        onPress={() => router.push(`/stop-map/${stop.code}`)}
        accessibilityRole="button"
        accessibilityLabel={`Map of ${stop.name}. Opens in full`}
        style={StyleSheet.absoluteFill}
      >
        <View style={[styles.open, { top: insets.top + (BACK_REACH - OPEN) / 2 + 2, backgroundColor: p.bg, boxShadow: `0 1px 0 ${p.edge}` }]}>
          <Icon name="maximize-2" size={19} color={p.ink} />
        </View>
      </Press>
    </View>
  );
}

const OPEN = 44;

const styles = StyleSheet.create({
  // Level with the way back.
  open: { position: 'absolute', right: 16, width: OPEN, height: OPEN, borderRadius: OPEN / 2, alignItems: 'center', justifyContent: 'center' },
});
