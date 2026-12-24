import { router } from 'expo-router';
import { useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View, useColorScheme } from 'react-native';
import { theme } from '@transport/shared';
import { useDeviceLocation } from '../hooks/useDeviceLocation';
import { usePullRefresh } from '../hooks/usePullRefresh';
import { AlertBanner } from './AlertBanner';
import { StopSections } from './StopSections';
import { Field, StopResults } from './trip/Planner';

/** Find a stop, or see the ones nearby, on the map and saved. */
export function BusesPanel() {
  const p = useColorScheme() === 'dark' ? theme.dark : theme.light;
  const { device, locate } = useDeviceLocation();
  const [query, setQuery] = useState('');
  const [token, setToken] = useState(0);
  const { refreshing, onRefresh } = usePullRefresh(async () => {
    setToken((t) => t + 1);
    await locate(true);
  });
  return (
    <View style={[styles.fill, { backgroundColor: p.bg }]}>
      <View style={[styles.top, { backgroundColor: p.top }]}>
        <View style={[styles.search, { backgroundColor: p.bg }]}>
          <Field label="Find a bus stop" value={query} onChange={setQuery} />
        </View>
      </View>
      <ScrollView
        style={styles.fill}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        automaticallyAdjustKeyboardInsets
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        <AlertBanner />
        {query.trim() ? (
          <StopResults query={query} onPick={(s) => router.push(`/stop/${s.code}`)} />
        ) : (
          <StopSections from={device} refreshToken={token} />
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  top: { paddingHorizontal: 16, paddingTop: 4, paddingBottom: 16 },
  search: { flexDirection: 'row', paddingLeft: 14, borderRadius: theme.radius },
});
