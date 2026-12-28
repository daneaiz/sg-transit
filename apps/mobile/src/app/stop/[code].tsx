import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { findStop, findRoute, mergeServices, stopServices, stops, theme, type ServiceRow as ServiceRowData } from '@transport/shared';
import { AlertBanner } from '../../components/AlertBanner';
import { PlacesButton, usePlacesButtonReach } from '../../components/PlacesButton';
import { ServiceRow } from '../../components/ServiceRow';
import { SpotTop } from '../../components/SpotPicture';
import { Toast } from '../../components/trip/Toast';
import { Appear } from '../../components/ui/Appear';
import { Fold } from '../../components/ui/Fold';
import { GlideList } from '../../components/ui/GlideList';
import { LoadingNote } from '../../components/ui/Loading';
import { Note } from '../../components/ui/Note';
import { Press } from '../../components/ui/Press';
import { SaveButton } from '../../components/ui/SaveButton';
import { Text } from '../../components/ui/Text';
import { useArrivals } from '../../hooks/useArrivals';
import { useFavourites } from '../../hooks/useFavourites';
import { useNotice } from '../../hooks/useNotice';
import { useNow } from '../../hooks/useNow';
import { usePalette } from '../../hooks/usePalette';
import { useQuest } from '../../hooks/useQuest';
import { usePins } from '../../hooks/usePins';
import { savedBuses, savedText, toggleBus, useSavedList } from '../../hooks/useSaved';
import { useToast } from '../../hooks/useToast';
import { openRide } from '../../lib/openRide';
import { busKey, type SavedBus } from '../../lib/savedThings';
import { NO_TIMES, busesNote, isStale, staleTimesLabel, steadyKeys, stopTitle, timesMissing, towards, updatedLabel } from '../../lib/stopView';

export default function StopRoute() {
  const { code } = useLocalSearchParams<{ code: string }>();
  // key remounts the hooks per stop, so a late response for a previous code cannot land.
  return <StopScreen key={code} code={String(code)} />;
}

function StopScreen({ code }: { code: string }) {
  const p = usePalette();
  const stop = findStop(stops, code);
  const { data, error, lastSuccess, refresh } = useArrivals(code);
  const { isSaved, toggle, add } = useFavourites();
  const { trip, collection } = useQuest();
  const { toast, say, clear } = useToast();
  const insets = useSafeAreaInsets();
  const reach = usePlacesButtonReach();
  const leads = !!stop && !!stopServices[code]?.length;
  const now = useNow();
  const [refreshing, setRefreshing] = useState(false);
  const saved = isSaved(code);
  const stale = isStale(now, lastSuccess);
  // The buses are still listed without their times, as they can be ridden all the same.
  const missing = timesMissing({ data, error }, stopServices[code], now, useNotice(now)?.on ?? false);
  const rows = data || missing ? mergeServices(data?.services ?? [], stopServices[code]) : [];
  const { pinned, togglePin } = usePins(code, rows);
  const { items: buses } = useSavedList(savedBuses);
  const keys = steadyKeys(rows);
  const listed = rows.map((row, i) => {
    const end = findRoute(row.service, code, row.destination)?.route.stops.at(-1);
    const bus: SavedBus | null = end === undefined ? null : { service: row.service, end, stop: code };
    return { key: keys[i], row, bus, to: towards(row, end, stops), pinned: pinned(row) };
  });
  type Listed = (typeof listed)[number];
  const onTop = listed.filter((x) => x.pinned);

  // A pinned bus is one to keep an eye on, so its stop goes to Saved. Unpinning leaves the stop there.
  const onPin = (row: ServiceRowData, on: boolean) => {
    if (!on) add(code);
    void togglePin(row);
    say(`Bus ${row.service} is ${on ? 'unpinned' : 'pinned'}`);
  };
  const onSave = async (bus: SavedBus, on: boolean) => {
    if (await toggleBus(bus)) say(savedText(`Bus ${bus.service}`, !on));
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

  const service = ({ row, bus, to, pinned: on }: Listed) => {
    const kept = bus !== null && buses.some((b) => busKey(b) === busKey(bus));
    return (
      <ServiceRow
        row={row}
        now={now}
        stale={stale}
        noTimes={missing}
        to={to}
        // One trip at a time.
        ride={bus && !trip ? { isNew: !collection.rode.includes(`bus:${row.service}`), onPress: () => openRide(code, row) } : undefined}
        pin={{ on, onToggle: () => onPin(row, on) }}
        save={bus ? { on: kept, onToggle: () => void onSave(bus, kept) } : undefined}
      />
    );
  };

  return (
    <View style={[styles.flex, { backgroundColor: p.bg }]}>
      <SpotTop stop={stop} />
      <View style={styles.head}>
        <View style={styles.titleRow}>
          <Text accessibilityRole="header" style={[styles.name, { color: p.ink }]}>{stopTitle(stop, code)}</Text>
          <SaveButton
            name={stopTitle(stop, code)}
            on={saved}
            onPress={() => {
              toggle(code);
              say(savedText(stop?.name ?? `Stop ${code}`, !saved));
            }}
          />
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
      <ScrollView contentContainerStyle={{ paddingBottom: leads ? reach : 0 }} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}>
        <AlertBanner style={styles.alert} />
        {listed.length > 0 ? (
          <Appear>
            {/* Two lists, so a bus closes up in one as it opens in the other. */}
            <View style={{ backgroundColor: p.panel }}>
              <Fold already={onTop.length > 0}>
                {onTop.length > 0 ? (
                  <Text accessibilityRole="header" style={[styles.pinned, { color: p.mute }]}>Pinned</Text>
                ) : null}
              </Fold>
              <GlideList items={onTop} render={service} />
            </View>
            <GlideList items={listed.filter((x) => !x.pinned)} render={service} />
          </Appear>
        ) : data ? <Note text="No buses due right now." />
          : error ? <Note title="Couldn't load bus times" text="Check your connection, then pull down to try again." />
          : <LoadingNote text="Loading bus times" />}
        {footer ? <Text style={[styles.foot, { color: p.mute }]}>{footer}</Text> : null}
      </ScrollView>
      {leads ? <PlacesButton stop={code} /> : null}
      <Toast low inset={leads ? reach : insets.bottom} toast={toast} onGone={clear} />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  head: { paddingHorizontal: 20 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 10 },
  name: { flex: 1, fontSize: 29, lineHeight: 34, fontWeight: '700' },
  where: { marginTop: 2, fontSize: 17 },
  rule: { height: 1, marginTop: 12, marginHorizontal: -20 },
  failed: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 14, marginBottom: 12, paddingLeft: 14, borderRadius: theme.radius },
  failedText: { flex: 1, fontSize: 15 },
  again: { minHeight: 48, justifyContent: 'center', paddingHorizontal: 14 },
  againText: { fontSize: 15, fontWeight: '700' },
  alert: { marginHorizontal: 20, marginTop: 14 },
  pinned: { paddingTop: 12, paddingHorizontal: 20, fontSize: 15, lineHeight: 18, fontWeight: '600' },
  foot: { padding: 20, paddingBottom: 40, fontSize: 14, lineHeight: 20 },
});
