import { router } from 'expo-router';
import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { theme } from '@transport/shared';
import { usePalette } from '../../hooks/usePalette';
import { savedPlaces, savedText, togglePlace, useSavedList } from '../../hooks/useSaved';
import { lightApp } from '../../lib/flavour';
import { tick } from '../../lib/haptics';
import { shortDate } from '../../lib/leaveTime';
import { byVisit, placeKey, restored, ticked, type SavedPlace } from '../../lib/savedThings';
import { placeDetail, placeName } from '../../lib/search';
import type { Going } from '../SavedPanel';
import { GlideList } from '../ui/GlideList';
import { Icon } from '../ui/Icons';
import { Note } from '../ui/Note';
import { Press } from '../ui/Press';
import { SaveButton } from '../ui/SaveButton';
import type { HeadIcon } from '../ui/SectionHead';
import { Text } from '../ui/Text';
import { AddButton, Heading } from './ListParts';

type Row = { key: string; heading: string; icon: HeadIcon } | { key: string; saved: SavedPlace };

const keyOf = (s: SavedPlace) => placeKey(s.place);

/** Places to visit, then those been to. A finished trip moves one down by itself, and so does a tick from the rider. */
export function SavedPlaces({ onPlan, say }: { onPlan(going: Going): void; say(text: string, undo?: () => void): void }) {
  const { items, ready } = useSavedList(savedPlaces);
  const rows = useMemo((): Row[] => {
    const { toVisit, been } = byVisit(items);
    return [
      ...(toVisit.length ? [{ key: 'visit', heading: 'To visit', icon: 'map-pin' as const }] : []),
      ...toVisit.map((s) => ({ key: `v:${keyOf(s)}`, saved: s })),
      ...(been.length ? [{ key: 'been', heading: 'Been there', icon: 'check-circle' as const }] : []),
      ...been.map((s) => ({ key: `b:${keyOf(s)}`, saved: s })),
    ];
  }, [items]);

  const flip = (s: SavedPlace) => savedPlaces.update((l) => ticked(l, keyOf(s), Date.now()));
  const onTick = async (s: SavedPlace) => {
    tick();
    // Taking a tick off needs no words: the place goes back up the list.
    if ((await flip(s)) && !s.visited) say(`${placeName(s.place)}, been there!`, () => void savedPlaces.update((l) => l.map((x) => (keyOf(x) === keyOf(s) ? s : x))));
  };
  const remove = async (s: SavedPlace) => {
    const index = items.indexOf(s);
    if (await togglePlace(s.place)) {
      say(savedText(placeName(s.place), false), () => void savedPlaces.update((l) => restored(l, s, index, keyOf)));
    }
  };

  if (!ready) return null;
  return (
    <>
      <GlideList
        items={rows}
        render={(r) => ('heading' in r ? <Heading text={r.heading} icon={r.icon} /> : (
          <Place
            saved={r.saved}
            onTick={() => void onTick(r.saved)}
            onOpen={() => onPlan({ from: null, to: r.saved.place })}
            onRemove={() => void remove(r.saved)}
          />
        ))}
      />
      {items.length === 0 ? (
        <View style={styles.empty}>
          <Note boxed title="Nowhere on the list yet" text="Somewhere you keep meaning to go? Add it before you forget the name." />
        </View>
      ) : null}
      <AddButton label="Add a place" onPress={() => router.push('/add-place')} />
    </>
  );
}

function Place({ saved: { place, visited }, onTick, onOpen, onRemove }: {
  saved: SavedPlace; onTick(): void; onOpen(): void; onRemove(): void;
}) {
  const p = usePalette();
  const name = placeName(place);
  const byTrip = visited?.by === 'trip';
  const lit = byTrip && !lightApp;
  const detail = visited ? `${byTrip ? 'Finished a trip here' : 'Ticked it yourself'}, ${shortDate(visited.at)}` : placeDetail(place);
  const circle = (
    <View
      style={[
        styles.circle,
        visited ? { backgroundColor: lit ? theme.accent : p.button } : { borderWidth: 2, borderColor: p.mute },
      ]}
    >
      {visited ? <Icon name="check" size={16} color={lit ? theme.onAccent : p.onButton} /> : null}
    </View>
  );
  return (
    <View style={[styles.row, { borderBottomColor: p.line }]}>
      {/* What a trip has ticked cannot be unticked. */}
      {byTrip ? <View style={styles.tick}>{circle}</View> : (
        <Press
          onPress={onTick}
          accessibilityRole="checkbox"
          accessibilityLabel={`Been to ${name}`}
          accessibilityState={{ checked: !!visited }}
          style={styles.tick}
        >
          {circle}
        </Press>
      )}
      <Press onPress={onOpen} accessibilityRole="button" accessibilityLabel={`${name}, ${detail}. Find trips there`} style={styles.main}>
        <Text style={[styles.name, { color: p.ink }]} numberOfLines={1}>{name}</Text>
        {detail ? <Text style={[styles.detail, { color: p.mute }]} numberOfLines={1}>{detail}</Text> : null}
      </Press>
      <SaveButton name={name} on onPress={onRemove} />
    </View>
  );
}

const styles = StyleSheet.create({
  empty: { marginTop: 20 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 20, borderBottomWidth: 1 },
  tick: { width: 44, height: 44, marginLeft: -10, alignItems: 'center', justifyContent: 'center' },
  circle: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  main: { flex: 1, minHeight: 68, justifyContent: 'center', gap: 1, paddingVertical: 12 },
  name: { fontSize: 17, fontWeight: '600' },
  detail: { fontSize: 15 },
});
