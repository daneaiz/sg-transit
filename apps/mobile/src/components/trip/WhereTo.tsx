import { useMemo, useState, type ComponentProps } from 'react';
import { StyleSheet, View } from 'react-native';
import { distanceKm, formatKm, stops, type BusStop, type PlaceResult, type Point } from '@transport/shared';
import { useFavourites } from '../../hooks/useFavourites';
import { usePalette } from '../../hooks/usePalette';
import { recentPlaces, useRecentPlaces } from '../../hooks/useRecentPlaces';
import { savedPlaces, useSavedList } from '../../hooks/useSaved';
import { stopsWithin, type Located } from '../../lib/locationCheck';
import { savedToOffer } from '../../lib/recentPlaces';
import { savedEntries } from '../../lib/saved';
import { byVisit, placeKey } from '../../lib/savedThings';
import { placeDetail, placeName } from '../../lib/search';
import { Appear } from '../ui/Appear';
import { Button } from '../ui/Button';
import { Icon } from '../ui/Icons';
import { Note } from '../ui/Note';
import { Press } from '../ui/Press';
import { Text } from '../ui/Text';

/** Where to go, before anything is typed: the places last picked, then what is saved, farthest first. A line of cheer when there are neither. */
export function WhereTo({ from, liner, onPick }: {
  /** Where the trip starts, once that is known well enough. */
  from: Point | null; liner: string; onPick(pl: PlaceResult): void;
}) {
  const recent = useRecentPlaces();
  const { codes } = useFavourites();
  const { items, ready } = useSavedList(savedPlaces);
  // Measured anew only after a real move, so that rows do not trade places under the finger.
  const [at, setAt] = useState(from);
  if (from ? !at || distanceKm(at, from) > MOVED_KM : at) setAt(from);
  const saved = useMemo(() => savedToOffer(
    byVisit(items).toVisit.map((s) => s.place),
    savedEntries(codes, stops).flatMap((e) => (e.stop ? [e.stop] : [])),
    at,
    recent ?? [],
  ), [items, codes, at, recent]);
  if (!recent || !ready) return null;
  if (recent.length === 0 && saved.length === 0) return <Note text={liner} />;
  return (
    <Appear key={recent.length > 0 ? 'recent' : 'saved'}>
      {recent.length > 0 ? (
        <View style={styles.section}>
          <SectionHead title="Recent" clearLabel="Clear recent places" onClear={() => void recentPlaces.clear()} />
          {recent.map((pl) => (
            <Row key={placeKey(pl)} icon="clock" title={placeName(pl)} detail={placeDetail(pl)} onPress={() => onPick(pl)} />
          ))}
        </View>
      ) : null}
      {saved.length > 0 ? (
        <View style={styles.section}>
          <SectionHead title="Saved" />
          {/* A new order fades in, rather than have rows jump. */}
          <Appear key={saved.map((o) => o.key).join()} from={0}>
            {saved.map((o) => (
              <Row
                key={o.key}
                icon={o.icon}
                title={o.name}
                detail={o.close ? "You're close by to this 👀" : o.detail}
                far={o.km === null ? undefined : formatKm(o.km)}
                disabled={o.close}
                onPress={() => onPick(o.place)}
              />
            ))}
          </Appear>
        </View>
      ) : null}
    </Appear>
  );
}

const FEW = 5;
const MOVED_KM = 0.1;

/** Every stop where a rider of uncertain position may be. Without distances, which would be guesses. */
export function StopChoice({ at, onPick }: { at: Located; onPick(s: BusStop): void }) {
  const p = usePalette();
  const [all, setAll] = useState(false);
  const { lat, lng, accuracy } = at;
  const near = useMemo(() => stopsWithin({ lat, lng, accuracy }), [lat, lng, accuracy]);
  return (
    <Appear>
      <Text accessibilityRole="header" style={[styles.heading, styles.which, { color: p.ink }]}>Which stop are you at?</Text>
      {(all ? near : near.slice(0, FEW)).map((s) => (
        <Row key={s.code} title={s.name} detail={`Stop ${s.code}, ${s.road}`} onPress={() => onPick(s)} />
      ))}
      <Press onPress={() => setAll(!all)} accessibilityRole="button" style={styles.more}>
        <Text style={[styles.title, { color: p.ink }]}>{all ? 'Show fewer stops' : 'Show more stops'}</Text>
      </Press>
    </Appear>
  );
}

/** Says that the position is rough. onPickStop: for where the stops to pick from are not right below. */
export function RoughNote({ onPage, onPickStop }: { /** Lies on the grey page rather than on white. */ onPage?: boolean; onPickStop?(): void }) {
  const p = usePalette();
  return (
    <Appear style={[styles.note, onPage ? { marginHorizontal: 16, backgroundColor: p.card, borderColor: p.card } : { borderColor: p.line }]}>
      <Icon name="info" size={20} color={p.ink} />
      <View style={styles.words}>
        <View accessible accessibilityLiveRegion="polite" style={styles.said}>
          <Text style={[styles.title, { color: p.ink }]}>Rough location</Text>
          <Text style={[styles.text, { color: p.mute }]}>
            {onPickStop ? 'Trips may start from the wrong stop. Pick yours, or turn on Wi-Fi for a sharper location.'
              : 'Pick your stop below, or turn on Wi-Fi for a sharper location.'}
          </Text>
        </View>
        {onPickStop ? <Button small label="Pick my stop" onPress={onPickStop} /> : null}
      </View>
    </Appear>
  );
}

/** Names a list, and offers to clear it. */
export function SectionHead({ title, clearLabel, onClear }: { title: string; clearLabel?: string; onClear?(): void }) {
  const p = usePalette();
  return (
    <View style={styles.head}>
      <Text accessibilityRole="header" style={[styles.heading, { color: p.ink }]}>{title}</Text>
      {onClear ? (
        <Press onPress={onClear} accessibilityRole="button" accessibilityLabel={clearLabel} hitSlop={8} style={styles.clear}>
          <Text style={[styles.clearText, { color: p.mute }]}>Clear</Text>
        </Press>
      ) : null}
    </View>
  );
}

export function Row({ icon, title, detail, far, disabled, onPress }: {
  icon?: ComponentProps<typeof Icon>['name']; title: string; detail: string; /** The distance to it. */ far?: string; disabled?: boolean; onPress(): void;
}) {
  const p = usePalette();
  return (
    <Press
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={`${title}, ${detail}${far ? `, ${far} away` : ''}`}
      accessibilityState={{ disabled: !!disabled }}
      style={[styles.row, { borderBottomColor: p.line }]}
    >
      {icon ? <Icon name={icon} size={20} color={p.mute} /> : null}
      <View style={styles.main}>
        <Text style={[styles.title, { color: disabled ? p.mute : p.ink }]} numberOfLines={1}>{title}</Text>
        {detail ? <Text style={[styles.detail, { color: p.mute }]} numberOfLines={1}>{detail}</Text> : null}
      </View>
      {far ? <Appear from={0}><Text style={[styles.detail, { color: p.mute }]}>{far}</Text></Appear> : null}
    </Press>
  );
}

const styles = StyleSheet.create({
  section: { marginBottom: 14 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 40, paddingHorizontal: 20 },
  heading: { fontSize: 19, fontWeight: '700' },
  clear: { minHeight: 40, justifyContent: 'center', paddingLeft: 12 },
  clearText: { fontSize: 15, fontWeight: '600' },
  which: { marginTop: 20, marginBottom: 2, paddingHorizontal: 20 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 64, marginHorizontal: 20, paddingVertical: 10, borderBottomWidth: 1 },
  main: { flex: 1, gap: 1 },
  title: { fontSize: 17, fontWeight: '600' },
  detail: { fontSize: 15 },
  more: { minHeight: 52, justifyContent: 'center', paddingHorizontal: 20 },
  note: { flexDirection: 'row', gap: 10, marginHorizontal: 20, marginBottom: 14, paddingHorizontal: 14, paddingVertical: 13, borderWidth: 1, borderRadius: 10 },
  words: { flex: 1, gap: 12 },
  said: { gap: 2 },
  text: { fontSize: 16, lineHeight: 22 },
});
