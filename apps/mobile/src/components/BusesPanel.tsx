import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { theme } from '@transport/shared';
import { useDeviceLocation } from '../hooks/useDeviceLocation';
import { usePalette } from '../hooks/usePalette';
import { usePullRefresh } from '../hooks/usePullRefresh';
import { AlertBanner } from './AlertBanner';
import { StopSections } from './StopSections';
import { Field, StopResults } from './trip/Planner';
import { Icon } from './ui/Icons';
import { Text } from './ui/Text';

/** Find a stop, or see the ones nearby, on the map and saved. */
export function BusesPanel({ onSample }: { /** Offers the sample trip. Left out during a trip. */ onSample?(): void }) {
  const p = usePalette();
  const { device, locate, state, request } = useDeviceLocation();
  const [query, setQuery] = useState('');
  const [token, setToken] = useState(0);
  const { refreshing, onRefresh } = usePullRefresh(async () => {
    setToken((t) => t + 1);
    await locate(true);
  });
  return (
    <View style={[styles.fill, { backgroundColor: p.bg }]}>
      <View style={styles.top}>
        <Text accessibilityRole="header" style={[styles.title, { color: p.ink }]}>Buses</Text>
        <View style={[styles.search, { backgroundColor: p.panel }]}>
          <Icon name="search" size={20} color={p.mute} />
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
        <AlertBanner style={styles.alert} />
        {query.trim() ? (
          <StopResults query={query} onPick={(s) => router.push(`/stop/${s.code}`)} />
        ) : (
          <>
            <StopSections from={device} location={state} onAllow={() => void request()} refreshToken={token} />
            {onSample ? (
              <Pressable onPress={onSample} accessibilityRole="button" style={styles.sample}>
                <Text style={[styles.sampleText, { color: p.ink }]}>Try a sample trip</Text>
                <Text style={{ color: p.mute, fontSize: 15 }}>A pretend 2-minute ride. Saves no XP.</Text>
              </Pressable>
            ) : null}
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  top: { paddingHorizontal: 20 },
  title: { fontSize: 32, lineHeight: 38, fontWeight: '700' },
  search: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 12, marginBottom: 6, paddingLeft: 16, borderRadius: theme.radius },
  alert: { marginHorizontal: 20, marginTop: 10 },
  sample: { marginHorizontal: 20, paddingVertical: 18, gap: 2 },
  sampleText: { fontSize: 17, fontWeight: '600' },
});
