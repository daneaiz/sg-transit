import { useState } from 'react';
import { RefreshControl, ScrollView, useColorScheme } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { theme } from '@transport/shared';
import { AlertBanner } from '../components/AlertBanner';
import { StopSections } from '../components/StopSections';
import { useDeviceLocation } from '../hooks/useDeviceLocation';
import { usePullRefresh } from '../hooks/usePullRefresh';

/** The stop sections of Home on their own, for a rider whose Home is showing the ride. */
export default function BusTimes() {
  const p = useColorScheme() === 'dark' ? theme.dark : theme.light;
  const insets = useSafeAreaInsets();
  const { device, locate } = useDeviceLocation();
  const [token, setToken] = useState(0);
  const { refreshing, onRefresh } = usePullRefresh(async () => {
    setToken((t) => t + 1);
    await locate(true);
  });
  return (
    <ScrollView
      style={{ backgroundColor: p.bg }}
      contentContainerStyle={{ paddingBottom: insets.bottom }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
    >
      <AlertBanner />
      <StopSections from={device} refreshToken={token} />
    </ScrollView>
  );
}
