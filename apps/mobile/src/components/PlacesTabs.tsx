import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { bestBuses, formatKm, placesAlong, type PlaceAlong, type PlaceKind } from '@transport/shared';
import { usePalette } from '../hooks/usePalette';
import type { usePullUp } from '../hooks/usePullUp';
import { SCREEN_MS } from '../lib/motion';
import { openRide } from '../lib/openRide';
import { Appear } from './ui/Appear';
import { Fold } from './ui/Fold';
import { Icon } from './ui/Icons';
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
/** As many bus numbers as fit on one line. The rest are a tap away. */
const MOST = 5;
/** To the nearest 10 m, as it is a straight line and not the way there. */
const walk = (km: number) => `about ${formatKm(Math.max(1, Math.round(km * 100)) / 100)}`;

/**
 * What the buses of a stop go past: stations, malls and food, each with the buses to take. A tap on one says where to get off.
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
  const { open, settle, handle, pulled } = pull;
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
              stop={stop} kind={key} places={found.places.filter((f) => f.kind === key)} foot={foot}
              up={open} onUp={() => settle(true)} onPulled={pulled}
            />
          </View>
        </Appear>
      ) : null)}
    />
  );
}

function Places({ stop, kind, places, foot, up, onUp, onPulled }: {
  stop: string; kind: PlaceKind; places: PlaceAlong[]; foot: number;
  /** Whether the drawer is open, which it is to be when a place is. */
  up: boolean;
  onUp(): void;
  onPulled(y: number): void;
}) {
  const p = usePalette();
  const list = useRef<ComponentRef<typeof FlatList<PlaceAlong>>>(null);
  const [open, setOpen] = useState<readonly string[]>([]);
  // Closed, it shows its first places.
  useEffect(() => {
    if (!up) list.current?.scrollToOffset({ offset: 0, animated: true });
  }, [up]);
  if (places.length === 0) return <Text style={[styles.none, { color: p.mute }]}>{NONE[kind]}</Text>;
  return (
    <FlatList
      ref={list}
      data={places}
      extraData={open}
      keyExtractor={(place) => place.name}
      contentContainerStyle={{ paddingBottom: foot }}
      ListHeaderComponent={<Text style={[styles.about, { color: p.mute }]}>Rough times with the walk, not the wait.</Text>}
      scrollEnabled={up}
      // Pulled down from the top of the list: put away.
      onScrollEndDrag={(e) => onPulled(e.nativeEvent.contentOffset.y)}
      onScrollToIndexFailed={() => {}}
      renderItem={({ item, index }) => (
        <PlaceRow
          stop={stop} place={item} open={open.includes(item.name)}
          onToggle={() => {
            const opens = !open.includes(item.name);
            setOpen(opens ? [...open, item.name] : open.filter((name) => name !== item.name));
            // To the top of the panel, as its buses unfold below it.
            if (!opens) return;
            onUp();
            list.current?.scrollToIndex({ index, animated: true });
          }}
        />
      )}
    />
  );
}

function PlaceRow({ stop, place, open, onToggle }: { stop: string; place: PlaceAlong; open: boolean; onToggle(): void }) {
  const p = usePalette();
  // Scrolled away and back while open, it comes back open.
  const [already] = useState(open);
  const { name, codes, minutes, buses } = place;
  const more = buses.length - MOST;
  const { fastest, leastWalk } = bestBuses(buses);
  return (
    <View style={{ borderBottomWidth: 1, borderBottomColor: p.line }}>
      <Press
        onPress={onToggle}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={`${name}${codes.length > 0 ? ' station' : ''}, about ${minutes} min with the walk, by bus ${buses.map((b) => b.service).join(', ')}`}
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
      <Fold already={already}>
        {open ? (
          <View style={styles.buses}>
            {buses.map((b) => {
              const tags = [leastWalk.includes(b) && 'Least walking', fastest.includes(b) && 'Fastest'].filter((t) => t !== false);
              return (
                <Press
                  key={b.service}
                  onPress={() => openRide(stop, { service: b.service, destination: b.to })}
                  accessibilityRole="button"
                  accessibilityLabel={`Bus ${[b.service, ...tags].join(', ')}, about ${b.minutes} min. Get off at ${b.off.name}, then walk ${walk(b.walkKm)}. See this bus`}
                  style={styles.bus}
                >
                  <View style={styles.number}><Plate label={b.service} /></View>
                  <View style={styles.fill}>
                    <Text style={[styles.off, { color: p.ink }]} numberOfLines={2}>Get off at {b.off.name}</Text>
                    <Text style={[styles.walk, { color: p.mute }]}>{b.minutes} min ride, then {walk(b.walkKm)} on foot</Text>
                    {tags.length > 0 ? (
                      <View style={styles.tags}>
                        {tags.map((tag) => <Text key={tag} style={[styles.tag, { color: p.ink, backgroundColor: p.panel }]}>{tag}</Text>)}
                      </View>
                    ) : null}
                  </View>
                  <Icon name="chevron-right" size={20} color={p.mute} />
                </Press>
              );
            })}
          </View>
        ) : null}
      </Fold>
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
  buses: { paddingBottom: 8 },
  bus: { flexDirection: 'row', alignItems: 'center', minHeight: 56, paddingHorizontal: 20, paddingVertical: 6 },
  number: { minWidth: 68, paddingRight: 10, alignItems: 'flex-start' },
  off: { fontSize: 16, lineHeight: 21, fontWeight: '500' },
  walk: { fontSize: 14, lineHeight: 19 },
  tags: { flexDirection: 'row', gap: 6, marginTop: 5 },
  tag: { overflow: 'hidden', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 4, fontSize: 13, lineHeight: 18, fontWeight: '600' },
});
