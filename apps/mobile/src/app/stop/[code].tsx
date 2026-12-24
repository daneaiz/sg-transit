import { Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View, useColorScheme } from 'react-native';
import { findStop, findRoute, mergeServices, stopServices, stops, theme, type ServiceRow as ServiceRowData } from '@transport/shared';
import { AlertBanner } from '../../components/AlertBanner';
import { ServiceRow } from '../../components/ServiceRow';
import { useArrivals } from '../../hooks/useArrivals';
import { useFavourites } from '../../hooks/useFavourites';
import { useNow } from '../../hooks/useNow';
import { useQuest } from '../../hooks/useQuest';
import { usePins } from '../../hooks/usePins';
import { openRide } from '../../lib/openRide';
import { pinnedFirst } from '../../lib/pins';
import { busesNote, isStale, rowLabels, stopTitle, updatedLabel } from '../../lib/stopView';

export default function StopRoute() {
  const { code } = useLocalSearchParams<{ code: string }>();
  // key remounts the hooks per stop, so a late response for a previous code cannot land.
  return <StopScreen key={code} code={String(code)} />;
}

function StopScreen({ code }: { code: string }) {
  const p = useColorScheme() === 'dark' ? theme.dark : theme.light;
  const { data, error, lastSuccess, refresh } = useArrivals(code);
  const { isSaved, toggle, add } = useFavourites();
  const { trip, collection } = useQuest();
  const now = useNow();
  const [refreshing, setRefreshing] = useState(false);
  const stop = findStop(stops, code);
  const saved = isSaved(code);
  const stale = isStale(now, lastSuccess);
  const rows = data ? mergeServices(data.services, stopServices[code]) : [];
  const labels = rowLabels(rows, stops);
  const { pinned, togglePin } = usePins(code, rows);
  const listed = pinnedFirst(rows.map((row, i) => ({ row, ...labels[i], pinned: pinned(row) })), (x) => x.pinned);

  // A pinned bus is one to keep an eye on, so its stop goes to My Stops. Unpinning leaves the stop there.
  const onPin = (row: ServiceRowData, on: boolean) => {
    if (!on) add(code);
    void togglePin(row);
  };

  const onRefresh = async () => {
    setRefreshing(true);
    try {
      await refresh();
    } finally {
      setRefreshing(false);
    }
  };

  const footer = [updatedLabel(now, lastSuccess, error), busesNote(rows)].filter(Boolean).join('\n');

  return (
    <View style={[styles.flex, { backgroundColor: p.bg }]}>
      <Stack.Screen options={{ title: 'Bus stop' }} />
      <View style={[styles.head, { backgroundColor: p.top }]}>
        <View style={styles.flex}>
          <Text accessibilityRole="header" style={[styles.name, { color: p.onTop }]}>{stopTitle(stop, code)}</Text>
          <Text style={{ color: p.onTop }}>{stop ? `${code} · ${stop.road}` : code}</Text>
        </View>
        <Pressable
          onPress={() => toggle(code)}
          accessibilityRole="button"
          accessibilityLabel={saved ? 'Remove from My Stops' : 'Save to My Stops'}
          hitSlop={12}
        >
          <Text style={{ fontSize: 28, color: saved ? p.topIcon : p.onTop }}>{saved ? '★' : '☆'}</Text>
        </Pressable>
      </View>
      <FlatList
        data={listed}
        keyExtractor={(x) => x.key}
        renderItem={({ item }) => (
          <ServiceRow
            row={item.row}
            now={now}
            stale={stale}
            to={item.to}
            ride={
              // One trip at a time.
              !trip && findRoute(item.row.service, code, item.row.destination)
                ? { isNew: !collection.rode.includes(`bus:${item.row.service}`), onPress: () => openRide(code, item.row) }
                : undefined
            }
            pin={{ on: item.pinned, onToggle: () => onPin(item.row, item.pinned) }}
          />
        )}
        ListHeaderComponent={<AlertBanner />}
        ListEmptyComponent={
          <Text style={[styles.empty, { color: p.mute }]}>
            {data ? 'No buses due right now' : error ? "Couldn't load arrivals." : 'Loading…'}
          </Text>
        }
        ListFooterComponent={footer ? <Text style={[styles.foot, { color: p.mute }]}>{footer}</Text> : undefined}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingTop: 4, paddingBottom: 16 },
  name: { fontSize: 24, fontWeight: '800' },
  empty: { padding: 24, textAlign: 'center' },
  foot: { padding: 16, paddingBottom: 40, textAlign: 'center', fontSize: 13, lineHeight: 19 },
});
