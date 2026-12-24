import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { theme } from '@transport/shared';
import { useDeviceLocation } from '../../hooks/useDeviceLocation';
import { usePalette } from '../../hooks/usePalette';
import { usePullRefresh } from '../../hooks/usePullRefresh';
import { AlertBanner } from '../AlertBanner';
import { SavedStops } from '../MyStopsPanel';
import { NearbyStops } from '../StopSections';
import { Drawer } from '../ui/Drawer';
import { Icon } from '../ui/Icons';
import { Tabs } from '../ui/Tabs';
import { Text } from '../ui/Text';
import { Field, StopResults } from './Planner';

type BusesView = 'nearby' | 'saved';

const VIEWS: { key: BusesView; label: string }[] = [
  { key: 'nearby', label: 'Nearby' },
  { key: 'saved', label: 'My Stops' },
];

/**
 * Other stops and their buses, looked up during a trip. The trip's header stays in sight above it, and a stop
 * opened from it comes back to it. Mounted only while open.
 */
export function OtherBuses({ below, closing, onClose, onClosed }: {
  /** How far down the screen the trip's header ends. */
  below: number;
  closing: boolean;
  onClose(): void;
  onClosed(): void;
}) {
  const p = usePalette();
  const insets = useSafeAreaInsets();
  const { device, locate, state, request } = useDeviceLocation();
  const [query, setQuery] = useState('');
  const [view, setView] = useState<BusesView>('nearby');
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
        <View style={styles.head}>
          <Text accessibilityRole="header" style={[styles.title, { color: p.ink }]}>Other buses</Text>
          <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Close" style={styles.close}>
            <Icon name="x" size={24} color={p.ink} />
          </Pressable>
        </View>
      }
    >
      <View style={[styles.search, { backgroundColor: p.panel }]}>
        <Icon name="search" size={20} color={p.mute} />
        <Field label="Find a bus stop" value={query} onChange={setQuery} />
      </View>
      {query.trim() ? null : <Tabs tabs={VIEWS} chosen={view} onChoose={(v) => setView(v)} />}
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
          <StopResults query={query} onPick={(s) => router.push(`/stop/${s.code}`)} />
        ) : view === 'nearby' ? (
          <NearbyStops from={device} location={state} onAllow={() => void request()} refreshToken={token} />
        ) : (
          <SavedStops from={device} refreshToken={token} />
        )}
      </ScrollView>
    </Drawer>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  // The close button is taller than the words, so the row is pulled in around it.
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: -12, marginBottom: -8 },
  title: { fontSize: 26, lineHeight: 32, fontWeight: '700' },
  close: { width: 44, height: 44, marginRight: -10, alignItems: 'center', justifyContent: 'center' },
  search: {
    flexDirection: 'row', alignItems: 'center', gap: 12, marginHorizontal: 20, marginBottom: 6, paddingLeft: 16,
    borderRadius: theme.radius,
  },
  alert: { marginHorizontal: 20, marginTop: 10 },
});
