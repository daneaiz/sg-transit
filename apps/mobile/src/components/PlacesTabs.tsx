import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { placesAlong, type PlaceAlong, type PlaceKind } from '@transport/shared';
import { usePalette } from '../hooks/usePalette';
import type { usePullUp } from '../hooks/usePullUp';
import { useQuest } from '../hooks/useQuest';
import { SCREEN_MS } from '../lib/motion';
import { planTo } from '../lib/planTo';
import { alongAsPlace } from '../lib/search';
import { Appear } from './ui/Appear';
import { LineTag, Plate } from './ui/Plate';
import { Press } from './ui/Press';
import { SwipeTabs } from './ui/SwipeTabs';
import { Text } from './ui/Text';

const TABS: { key: PlaceKind; label: string }[] = [{ key: 'station', label: 'MRT' }, { key: 'mall', label: 'Malls' }, { key: 'food', label: 'Food' }];
const NONE: Record<PlaceKind, string> = {
  food: 'No hawker centres on these buses. Pack a snack.',
  mall: 'No malls on these buses. Your wallet is safe.',
  station: 'No stations on these buses. It’s bus all the way.',
};
/** As many bus numbers as fit on one line. */
const MOST = 5;

/**
 * What the buses of a stop go past: stations, malls and food, each with the buses to take. A tap on one plans a trip there.
 * Fills a drawer that is pulled up.
 */
export function PlacesTabs({ stop, pull, foot, above, cover }: {
  stop: string;
  /** The drawer it is in. */
  pull: ReturnType<typeof usePullUp>;
  /** Room to leave under the last place. */
  foot: number;
  /** The top of the drawer. */
  above: ReactNode;
  /** Lies on the tabs while the drawer is closed, when no place shows. */
  cover?: ReactNode;
}) {
  const { open, handle, pulled } = pull;
  const [kind, setKind] = useState<PlaceKind>('station');
  // Looked up once the screen or the drawer has slid in, as it takes long enough to make that stutter.
  const [found, setFound] = useState<{ stop: string; places: PlaceAlong[] }>();
  useEffect(() => {
    const later = setTimeout(() => setFound({ stop, places: placesAlong(stop) }), SCREEN_MS);
    return () => clearTimeout(later);
  }, [stop]);
  const unseen = cover !== undefined && !open;
  return (
    <SwipeTabs<PlaceKind>
      tabs={TABS} chosen={kind} onChoose={setKind} grip={handle} above={above} cover={cover}
      page={(key) => (found?.stop === stop ? (
        <Appear key={stop} from={0} style={styles.fill}>
          <View accessibilityElementsHidden={unseen} importantForAccessibility={unseen ? 'no-hide-descendants' : 'auto'} style={styles.fill}>
            <Places
              kind={key} places={found.places.filter((f) => f.kind === key)} foot={foot}
              up={open} onPulled={pulled}
            />
          </View>
        </Appear>
      ) : null)}
    />
  );
}

function Places({ kind, places, foot, up, onPulled }: {
  kind: PlaceKind; places: PlaceAlong[]; foot: number;
  /** Whether the drawer is open. */
  up: boolean;
  onPulled(y: number): void;
}) {
  const p = usePalette();
  const list = useRef<ComponentRef<typeof FlatList<PlaceAlong>>>(null);
  // One trip at a time: on the way somewhere, the places are only there to read.
  const riding = useQuest().trip !== null;
  // Closed, it shows its first places.
  useEffect(() => {
    if (!up) list.current?.scrollToOffset({ offset: 0, animated: true });
  }, [up]);
  if (places.length === 0) return <Text style={[styles.none, { color: p.mute }]}>{NONE[kind]}</Text>;
  return (
    <FlatList
      ref={list}
      data={places}
      extraData={riding}
      keyExtractor={(place) => place.name}
      contentContainerStyle={{ paddingBottom: foot }}
      ListHeaderComponent={<Text style={[styles.about, { color: p.mute }]}>Rough times with the walk, not the wait.</Text>}
      scrollEnabled={up}
      // Pulled down from the top of the list: put away.
      onScrollEndDrag={(e) => onPulled(e.nativeEvent.contentOffset.y)}
      renderItem={({ item }) => <PlaceRow place={item} riding={riding} />}
    />
  );
}

function PlaceRow({ place, riding }: { place: PlaceAlong; riding: boolean }) {
  const p = usePalette();
  const { name, codes, minutes, buses } = place;
  const more = buses.length - MOST;
  return (
    <View style={{ borderBottomWidth: 1, borderBottomColor: p.line }}>
      <Press
        disabled={riding}
        onPress={() => planTo(alongAsPlace(place))}
        accessibilityRole={riding ? 'text' : 'button'}
        accessibilityLabel={`${name}${codes.length > 0 ? ' station' : ''}, about ${minutes} min with the walk, by bus ${buses.map((b) => b.service).join(', ')}${riding ? '' : '. Plan a trip here'}`}
        style={styles.row}
      >
        <View style={styles.line}>
          <View style={styles.names}>
            <Text style={[styles.name, { color: p.ink }]} numberOfLines={1}>{name}</Text>
            {codes.map((code) => <LineTag key={code} size="tiny" line={code} />)}
          </View>
          <Text style={[styles.minutes, { color: p.ink }]}>{minutes} min</Text>
        </View>
        <View style={styles.plates}>
          {buses.slice(0, MOST).map((b) => <Plate key={b.service} size="small" label={b.service} />)}
          {more > 0 ? <Text style={[styles.more, { color: p.mute }]}>+{more}</Text> : null}
        </View>
      </Press>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  about: { paddingHorizontal: 20, paddingTop: 10, fontSize: 14, lineHeight: 19 },
  none: { paddingHorizontal: 20, paddingTop: 18, fontSize: 16, lineHeight: 22 },
  row: { gap: 7, paddingHorizontal: 20, paddingTop: 11, paddingBottom: 12 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  names: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 5 },
  name: { flexShrink: 1, marginRight: 3, fontSize: 17, lineHeight: 22, fontWeight: '600' },
  minutes: { fontSize: 17, lineHeight: 22, fontWeight: '600' },
  plates: { flexDirection: 'row', alignItems: 'center', gap: 6, overflow: 'hidden' },
  more: { fontSize: 15, lineHeight: 20 },
});
