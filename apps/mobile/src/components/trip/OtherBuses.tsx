import { router } from 'expo-router';
import { useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { theme } from '@transport/shared';
import { useDeviceLocation } from '../../hooks/useDeviceLocation';
import { usePalette } from '../../hooks/usePalette';
import { usePullRefresh } from '../../hooks/usePullRefresh';
import { AlertBanner } from '../AlertBanner';
import { NearbyStops } from '../StopSections';
import { Drawer } from '../ui/Drawer';
import { Icon } from '../ui/Icons';
import { Field, StopResults } from './Planner';

/**
 * Stops nearby or found by name, looked up during a trip. The trip's header shows dimmed above it, and a stop
 * opened from it comes back to it. Mounted only while open.
 */
export function OtherBuses({ below, closing, onClosed }: {
  /** How far down the screen the trip's header ends. */
  below: number;
  closing: boolean;
  onClosed(): void;
}) {
  const p = usePalette();
  const insets = useSafeAreaInsets();
  const { device, locate, state, request } = useDeviceLocation();
  const [query, setQuery] = useState('');
  const [token, setToken] = useState(0);
  const { refreshing, onRefresh } = usePullRefresh(async () => {
    setToken((t) => t + 1);
    await locate(true);
  });
  return (
    <Drawer
      name="other buses"
      below={below}
      closing={closing}
      onClose={onClosed}
      top={
        <View style={[styles.search, { backgroundColor: p.panel }]}>
          <Icon name="search" size={20} color={p.mute} />
          <Field label="Find a bus stop" value={query} onChange={setQuery} />
        </View>
      }
    >
      <ScrollView
        style={styles.fill}
        contentContainerStyle={{ paddingBottom: insets.bottom + 12 }}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        automaticallyAdjustKeyboardInsets
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        <AlertBanner style={styles.alert} />
        {query.trim() ? (
          <StopResults query={query} from={device} onPick={(s) => router.push(`/stop/${s.code}`)} />
        ) : (
          <NearbyStops titled from={device} location={state} onAllow={() => void request()} refreshToken={token} />
        )}
      </ScrollView>
    </Drawer>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  search: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingLeft: 16, borderRadius: theme.radius },
  alert: { marginHorizontal: 20, marginTop: 10 },
});
