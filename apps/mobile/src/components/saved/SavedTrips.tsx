import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { planReward, type Collection } from '@transport/shared';
import { useNow } from '../../hooks/useNow';
import { usePalette } from '../../hooks/usePalette';
import { useQuest } from '../../hooks/useQuest';
import { savedText, savedTrips, toggleTrip, useSavedList } from '../../hooks/useSaved';
import { lightApp } from '../../lib/flavour';
import { leaveText } from '../../lib/leaveTime';
import { dayStart } from '../../lib/notice';
import { byDay, restored, tripKey, type SavedTrip } from '../../lib/savedThings';
import { placeName } from '../../lib/search';
import { legLabel } from '../../lib/tripPlanner';
import type { Going } from '../SavedPanel';
import { GlideList } from '../ui/GlideList';
import { Icon } from '../ui/Icons';
import { Note } from '../ui/Note';
import { LegPlate } from '../ui/Plate';
import { Press } from '../ui/Press';
import { SaveButton } from '../ui/SaveButton';
import { Text } from '../ui/Text';
import { AddButton, Heading } from './ListParts';

type Row = { key: string; heading: string } | { key: string; trip: SavedTrip; when: string | null };

/** Trips with a day to come, then those for any day. Opening one looks up its buses afresh. */
export function SavedTrips({ onPlan, say }: { onPlan(going?: Going): void; say(text: string, undo?: () => void): void }) {
  const { items, ready } = useSavedList(savedTrips);
  const { collection } = useQuest();
  // Changes once a day, which is all the list goes by.
  const today = dayStart(useNow());
  const rows = useMemo((): Row[] => {
    const { coming, anyDay } = byDay(items, today);
    return [
      ...(coming.length ? [{ key: 'coming', heading: 'Coming up' }] : []),
      ...coming.map((t) => ({ key: `c:${tripKey(t)}`, trip: t, when: leaveText(t.leaveAt!, today) })),
      ...(anyDay.length ? [{ key: 'any', heading: 'Any day' }] : []),
      ...anyDay.map((t) => ({ key: `a:${tripKey(t)}`, trip: t, when: null })),
    ];
  }, [items, today]);

  const remove = async (trip: SavedTrip) => {
    const index = items.indexOf(trip);
    if (await toggleTrip(trip)) {
      say(savedText('Trip', false), () => void savedTrips.update((l) => restored(l, trip, index, tripKey)));
    }
  };

  if (!ready) return null;
  return (
    <>
      <GlideList
        items={rows}
        render={(r) => ('heading' in r ? <Heading text={r.heading} icon="calendar" />
          : <Trip trip={r.trip} when={r.when} collection={collection} onOpen={() => onPlan(r.trip)} onRemove={() => void remove(r.trip)} />)}
      />
      {items.length === 0 ? (
        <View style={styles.empty}>
          <Note boxed title="No trips saved yet" text="Find a trip, tap “Save for later” and pick a day. Future you says thanks." />
        </View>
      ) : null}
      <AddButton label="Plan a trip" onPress={() => onPlan()} />
    </>
  );
}

function Trip({ trip, when, collection, onOpen, onRemove }: {
  trip: SavedTrip; when: string | null; collection: Collection; onOpen(): void; onRemove(): void;
}) {
  const p = usePalette();
  const to = placeName(trip.to);
  const from = trip.from ? `From ${placeName(trip.from)}` : 'From wherever you are';
  const { points } = planReward(trip.plan, collection);
  // From wherever the rider is, the way there is only known on the day, and what it comes to is a guess.
  const rides = trip.from ? trip.plan.legs.filter((l) => l.mode !== 'walk') : [];
  const worth = lightApp ? `${trip.plan.minutes} min` : `${points} XP`;
  const xp = trip.from ? worth : `About ${worth}`;
  return (
    <View style={[styles.trip, { borderBottomColor: p.line }]}>
      <Press
        onPress={onOpen}
        accessibilityRole="button"
        accessibilityLabel={[when, to, from, rides.map(legLabel).join(', '), xp].filter(Boolean).join('. ')}
        style={styles.main}
      >
        {when ? <Text style={[styles.when, { color: p.ink }]}>{when}</Text> : null}
        <Text style={[styles.to, { color: p.ink }]} numberOfLines={2}>{to}</Text>
        <Text style={[styles.from, { color: p.mute }]} numberOfLines={1}>{from}</Text>
        <View style={styles.legs}>
          {rides.map((leg, i) => (
            <View key={i} style={[styles.leg, i === rides.length - 1 && styles.last]}>
              <LegPlate leg={leg} size="small" />
              {i < rides.length - 1 ? <View style={styles.arrow}><Icon name="chevron-right" size={12} color={p.mute} /></View> : null}
            </View>
          ))}
          <Text style={[styles.xp, { color: p.ink }]}>{xp}</Text>
        </View>
      </Press>
      <SaveButton name={`trip to ${to}`} on onPress={onRemove} />
    </View>
  );
}

const styles = StyleSheet.create({
  empty: { marginTop: 20 },
  trip: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, borderBottomWidth: 1 },
  main: { flex: 1, paddingTop: 14, paddingBottom: 16 },
  when: { marginBottom: 3, fontSize: 15, fontWeight: '600' },
  to: { fontSize: 19, lineHeight: 24, fontWeight: '700' },
  from: { fontSize: 15 },
  legs: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 6, rowGap: 8, marginTop: 9 },
  leg: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  last: { marginRight: 6 },
  arrow: { opacity: 0.6 },
  xp: { fontSize: 17, lineHeight: 24, fontWeight: '700' },
});
