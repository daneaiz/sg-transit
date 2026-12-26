import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native';
import { findStop, findRoute, mergeServices, stopServices, stops, theme, type ServiceRow as ServiceRowData } from '@transport/shared';
import { AlertBanner } from '../../components/AlertBanner';
import { ServiceRow } from '../../components/ServiceRow';
import { Appear, Pop } from '../../components/ui/Appear';
import { BackLink } from '../../components/ui/Button';
import { BookmarkIcon } from '../../components/ui/Icons';
import { LoadingNote } from '../../components/ui/Loading';
import { Note } from '../../components/ui/Note';
import { Press } from '../../components/ui/Press';
import { Text } from '../../components/ui/Text';
import { useArrivals } from '../../hooks/useArrivals';
import { useFavourites } from '../../hooks/useFavourites';
import { useNotice } from '../../hooks/useNotice';
import { useNow } from '../../hooks/useNow';
import { usePalette } from '../../hooks/usePalette';
import { useQuest } from '../../hooks/useQuest';
import { usePins } from '../../hooks/usePins';
import { goBack } from '../../lib/goBack';
import { openRide } from '../../lib/openRide';
import { pinnedFirst } from '../../lib/pins';
import { NO_TIMES, busesNote, isStale, rowLabels, staleTimesLabel, stopTitle, timesMissing, updatedLabel } from '../../lib/stopView';

export default function StopRoute() {
  const { code } = useLocalSearchParams<{ code: string }>();
  // key remounts the hooks per stop, so a late response for a previous code cannot land.
  return <StopScreen key={code} code={String(code)} />;
}

function StopScreen({ code }: { code: string }) {
  const p = usePalette();
  const { data, error, lastSuccess, refresh } = useArrivals(code);
  const { isSaved, toggle, add } = useFavourites();
  const { trip, collection } = useQuest();
  const now = useNow();
  const [refreshing, setRefreshing] = useState(false);
  const stop = findStop(stops, code);
  const saved = isSaved(code);
  const stale = isStale(now, lastSuccess);
  // The buses are still listed without their times, as they can be ridden all the same.
  const missing = timesMissing({ data, error }, stopServices[code], now, useNotice(now)?.on ?? false);
  const rows = data || missing ? mergeServices(data?.services ?? [], stopServices[code]) : [];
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

  const failed = data !== undefined && error !== undefined;
  const footer = [failed || missing ? '' : updatedLabel(now, lastSuccess, error), busesNote(rows)].filter(Boolean).join('\n');

  return (
    <View style={[styles.flex, { backgroundColor: p.bg }]}>
      <View style={styles.head}>
        <BackLink label="Back" onPress={goBack} />
        <View style={styles.titleRow}>
          <Text accessibilityRole="header" style={[styles.name, { color: p.ink }]}>{stopTitle(stop, code)}</Text>
          <Press
            onPress={() => toggle(code)}
            accessibilityRole="button"
            accessibilityLabel={saved ? 'Remove from My Stops' : 'Save to My Stops'}
            hitSlop={6}
            style={styles.bookmark}
          >
            <Pop on={saved}><BookmarkIcon size={26} color={p.ink} filled={saved} /></Pop>
          </Press>
        </View>
        {stop ? <Text style={[styles.where, { color: p.mute }]}>{stop.road}, stop {code}</Text> : null}
        {failed || missing ? (
          <View style={[styles.failed, { backgroundColor: p.panel }]}>
            <Text style={[styles.failedText, { color: p.ink }]}>{missing ? NO_TIMES : staleTimesLabel(now, lastSuccess)}</Text>
            <Press onPress={() => void onRefresh()} accessibilityRole="button" style={styles.again}>
              <Text style={[styles.againText, { color: p.ink }]}>Try again</Text>
            </Press>
          </View>
        ) : <View style={[styles.rule, { backgroundColor: p.line }]} />}
      </View>
      <FlatList
        data={listed}
        keyExtractor={(x) => x.key}
        renderItem={({ item }) => (
          <Appear><ServiceRow
            row={item.row}
            now={now}
            stale={stale}
            noTimes={missing}
            to={item.to}
            ride={
              // One trip at a time.
              !trip && findRoute(item.row.service, code, item.row.destination)
                ? { isNew: !collection.rode.includes(`bus:${item.row.service}`), onPress: () => openRide(code, item.row) }
                : undefined
            }
            pin={{ on: item.pinned, onToggle: () => onPin(item.row, item.pinned) }}
          /></Appear>
        )}
        ListHeaderComponent={<AlertBanner style={styles.alert} />}
        ListEmptyComponent={
          missing ? undefined
            : data ? <Note text="No buses due right now." />
            : error ? <Note title="Couldn't load bus times" text="Check your connection, then pull down to try again." />
              : <LoadingNote text="Loading bus times" />
        }
        ListFooterComponent={footer ? <Text style={[styles.foot, { color: p.mute }]}>{footer}</Text> : undefined}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  head: { paddingHorizontal: 20 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  name: { flex: 1, fontSize: 29, lineHeight: 34, fontWeight: '700' },
  bookmark: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  where: { marginTop: 2, fontSize: 17 },
  rule: { height: 1, marginTop: 14 },
  failed: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 14, paddingLeft: 14, borderRadius: theme.radius },
  failedText: { flex: 1, fontSize: 15 },
  again: { minHeight: 48, justifyContent: 'center', paddingHorizontal: 14 },
  againText: { fontSize: 15, fontWeight: '700' },
  alert: { marginHorizontal: 20, marginTop: 14 },
  foot: { padding: 20, paddingBottom: 40, fontSize: 14, lineHeight: 20 },
});
