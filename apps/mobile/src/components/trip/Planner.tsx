import { router } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { planReward, theme } from '@transport/shared';
import type { BusStop, Collection, PlaceResult, Point, TripPlan } from '@transport/shared';
import { api } from '../../api';
import { useAddress } from '../../hooks/useAddress';
import { useDeviceLocation } from '../../hooks/useDeviceLocation';
import { usePalette } from '../../hooks/usePalette';
import { questStore } from '../../hooks/useQuest';
import { calmCase, createRequestGate, localStopResults, shouldSearchPlaces, stopAsPlace } from '../../lib/search';
import { offerablePlans, shouldReplan } from '../../lib/tripPlanner';
import { AlertBanner } from '../AlertBanner';
import { BackLink, Button } from '../ui/Button';
import { BusIcon, Icon } from '../ui/Icons';
import { Note } from '../ui/Note';
import { Text, TextInput } from '../ui/Text';
import { PlanCard } from './PlanCard';
import { PlanDetail } from './PlanDetail';

const DEBOUNCE_MS = 300;

type Search = { status: 'idle' | 'searching' | 'error' } | { status: 'done'; plans: TripPlan[] };

type Props = {
  collection: Collection;
  onStart(plan: TripPlan, to: string, now: number): Promise<void>;
  onClose(): void;
};

const placeName = (pl: PlaceResult) => calmCase(pl.building || pl.address);

export function Planner({ collection, onStart, onClose }: Props) {
  const p = usePalette();
  const { device, state, request } = useDeviceLocation();
  const address = useAddress(device);
  const [stop, setStop] = useState<BusStop | null>(null);
  const [place, setPlace] = useState<PlaceResult | null>(null);
  const [fromQuery, setFromQuery] = useState('');
  const [toQuery, setToQuery] = useState('');
  const [search, setSearch] = useState<Search>({ status: 'idle' });
  const [chosen, setChosen] = useState<TripPlan | null>(null);
  const [retry, setRetry] = useState(0);
  const [startFailed, setStartFailed] = useState(false);
  const gate = useRef(createRequestGate()).current;

  // A picked stop wins over the device position.
  const from: Point | null = stop ?? device ?? null;
  const fromRef = useRef(from);
  fromRef.current = from;
  // Search again when the start changes kind; moves of the device position are checked below.
  const fromKey = stop ? stop.code : device ? 'device' : null;

  const searchedFrom = useRef<Point | null>(null);

  useEffect(() => {
    const isCurrent = gate.next();
    setChosen(null);
    const origin = fromRef.current;
    if (!origin || !place) {
      setSearch({ status: 'idle' });
      return;
    }
    searchedFrom.current = origin;
    setSearch({ status: 'searching' });
    api.tripPlans(origin, place).then(
      (plans) => {
        if (isCurrent()) setSearch({ status: 'done', plans: offerablePlans(plans) });
      },
      () => {
        if (isCurrent()) setSearch({ status: 'error' });
      },
    );
  }, [fromKey, place, retry, gate]);

  // The rider has moved since the last search: search again, which also closes an open plan.
  // Must stay below the search effect, so a search it has just started is not repeated.
  useEffect(() => {
    if (!stop && place && device && shouldReplan(searchedFrom.current, device)) setRetry((n) => n + 1);
  }, [device]);

  // Start stays pressable: the store waits for storage itself, and ignores a second start.
  const startTrip = async (plan: TripPlan, to: string) => {
    setStartFailed(false);
    await onStart(plan, to, Date.now());
    if (!questStore.getTrip()) setStartFailed(true);
  };

  if (chosen && place) {
    return (
      <PlanDetail
        plan={chosen}
        reward={planReward(chosen, collection)}
        from={stop ? stop.name : 'Your location'}
        address={stop ? null : address}
        to={placeName(place)}
        location={device && state === 'ask' ? 'granted' : state}
        failed={startFailed}
        onAllowLocation={() => void request()}
        onBack={() => setChosen(null)}
        onStart={() => void startTrip(chosen, placeName(place))}
      />
    );
  }

  const pickStart = (s: BusStop) => {
    setStop(s);
    setFromQuery('');
  };
  const pickPlace = (pl: PlaceResult) => {
    setPlace(pl);
    setToQuery('');
  };
  const choosingStart = !stop && device === null;

  // What the fields ask for shows below them.
  const body = () => {
    if (choosingStart && fromQuery.trim()) return <StopResults query={fromQuery} onPick={pickStart} />;
    if (!place && toQuery.trim()) return <DestinationResults query={toQuery} onPick={pickPlace} />;
    if (!place) return <Note text="Type a place or a bus stop to see the trips you can take." />;
    if (choosingStart) return <Note text="Choose a stop to start from." />;
    if (search.status === 'error') {
      return (
        <Note title="Couldn't find trips" text="Check your connection, then try again.">
          <Button small label="Try again" onPress={() => setRetry((n) => n + 1)} />
        </Note>
      );
    }
    if (search.status !== 'done') return search.status === 'searching' ? <Note text="Finding trips…" /> : null;
    if (search.plans.length === 0) return <Note title="No trips found" text="Try a nearby place." />;
    return (
      <View style={styles.cards}>
        {search.plans.map((plan, i) => (
          <PlanCard
            key={i}
            plan={plan}
            collection={collection}
            onPress={() => {
              setStartFailed(false);
              setChosen(plan);
            }}
          />
        ))}
      </View>
    );
  };

  // Trips are cards, which need a page to lie on.
  const cards = place !== null && search.status === 'done' && search.plans.length > 0;
  const edge = cards ? 16 : 20;

  return (
    <View style={[styles.fill, { backgroundColor: cards ? p.page : p.bg }]}>
      <View style={{ paddingHorizontal: edge }}>
        <BackLink label="Quest" onPress={onClose} />
        <View style={[styles.box, cards ? { backgroundColor: p.card, boxShadow: `0 1px 0 ${p.edge}` } : { backgroundColor: p.panel }]}>
          <View style={styles.line}>
            <View style={[styles.dot, { borderColor: p.mute }]} />
            {stop ? (
              <Picked label="From" name={stop.name} onClear={() => setStop(null)} />
            ) : choosingStart ? (
              <Field label="Choose a stop to start from" value={fromQuery} onChange={setFromQuery} />
            ) : (
              <View style={styles.here}>
                <Text style={[styles.lineText, { color: device ? p.ink : p.mute }]}>
                  {device ? 'Your location' : 'Finding your location…'}
                </Text>
                {device && address ? <Text style={{ color: p.mute, fontSize: 15 }} numberOfLines={1}>{address}</Text> : null}
              </View>
            )}
          </View>
          <View style={[styles.rule, { backgroundColor: p.line }]} />
          <View style={styles.line}>
            <View style={[styles.dot, styles.endDot]} />
            {place ? (
              <Picked label="To" name={placeName(place)} onClear={() => setPlace(null)} />
            ) : (
              <Field label="Where to?" value={toQuery} onChange={setToQuery} autoFocus />
            )}
          </View>
        </View>
      </View>
      <ScrollView
        style={styles.fill}
        contentContainerStyle={styles.body}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        automaticallyAdjustKeyboardInsets
      >
        <AlertBanner style={{ marginHorizontal: edge }} />
        {body()}
      </ScrollView>
    </View>
  );
}

function Picked({ label, name, onClear }: { label: string; name: string; onClear(): void }) {
  const p = usePalette();
  return (
    <Pressable
      onPress={onClear}
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${name}. Change`}
      style={styles.picked}
    >
      <Text style={[styles.lineText, styles.pickedName, { color: p.ink }]} numberOfLines={1}>{name}</Text>
      <Icon name="x" size={20} color={p.mute} />
    </Pressable>
  );
}

export function Field({ label, value, autoFocus, onChange }: {
  label: string; value: string; autoFocus?: boolean; onChange(q: string): void;
}) {
  const p = usePalette();
  return (
    <TextInput
      value={value}
      onChangeText={onChange}
      placeholder={label}
      autoFocus={autoFocus}
      placeholderTextColor={p.mute}
      autoCorrect={false}
      autoCapitalize="none"
      clearButtonMode="while-editing"
      returnKeyType="search"
      accessibilityLabel={label}
      style={[styles.input, { color: p.ink }]}
    />
  );
}

/** `onBuses` adds a button that opens the stop instead of picking it. */
function Result({ title, detail, onPress, onBuses }: {
  title: string; detail: string; onPress(): void; onBuses?(): void;
}) {
  const p = usePalette();
  return (
    <View style={[styles.row, { borderBottomColor: p.line }]}>
      <Pressable onPress={onPress} accessibilityRole="button" style={styles.rowMain}>
        <Text style={[styles.rowTitle, { color: p.ink }]}>{title}</Text>
        <Text style={{ color: p.mute, fontSize: 15 }}>{detail}</Text>
      </Pressable>
      {onBuses ? (
        <Pressable
          onPress={onBuses}
          accessibilityRole="button"
          accessibilityLabel={`Buses at ${title}`}
          style={styles.buses}
        >
          <BusIcon size={20} color={p.ink} />
          <Text style={[styles.busesText, { color: p.ink }]}>Buses</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export function StopResults({ query, onPick }: { query: string; onPick(s: BusStop): void }) {
  const results = useMemo(() => localStopResults(query), [query]);
  if (results.length === 0) return <Note title="No stops found" text="Try part of the stop's name, or its 5-digit code." />;
  return results.map((s) => (
    <Result key={s.code} title={s.name} detail={`Stop ${s.code}, ${s.road}`} onPress={() => onPick(s)} />
  ));
}

function DestinationResults({ query, onPick }: { query: string; onPick(pl: PlaceResult): void }) {
  const p = usePalette();
  const stopResults = useMemo(() => localStopResults(query), [query]);
  const [places, setPlaces] = useState<PlaceResult[]>([]);
  const [message, setMessage] = useState('');
  const gate = useRef(createRequestGate()).current;

  useEffect(() => {
    const isCurrent = gate.next();
    setPlaces([]);
    setMessage('');
    if (!shouldSearchPlaces(query)) return;
    const timer = setTimeout(() => {
      setMessage('Searching…');
      api.searchPlaces(query.trim()).then(
        (r) => {
          if (!isCurrent()) return;
          setPlaces(r.slice(0, 5));
          setMessage(r.length ? '' : 'No places found.');
        },
        () => {
          if (isCurrent()) setMessage("Couldn't search places.");
        },
      );
    }, DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [query, gate]);

  return (
    <View>
      {places.length > 0 || message ? (
        <Text accessibilityRole="header" style={[styles.heading, { color: p.ink }]}>Places</Text>
      ) : null}
      {message ? <Text style={[styles.message, { color: p.mute }]}>{message}</Text> : null}
      {places.map((pl, i) => (
        <Result
          key={`${pl.postcode}-${pl.lat}-${pl.lng}-${i}`}
          title={placeName(pl)}
          detail={calmCase(pl.address)}
          onPress={() => onPick(pl)}
        />
      ))}
      {stopResults.length > 0 ? (
        <Text accessibilityRole="header" style={[styles.heading, { color: p.ink }]}>Bus stops</Text>
      ) : null}
      {stopResults.map((s) => (
        <Result
          key={s.code}
          title={s.name}
          detail={`Stop ${s.code}, ${s.road}`}
          onPress={() => onPick(stopAsPlace(s))}
          onBuses={() => router.push(`/stop/${s.code}`)}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  box: { marginTop: 4, paddingHorizontal: 16, paddingVertical: 2, borderRadius: 10 },
  line: { flexDirection: 'row', alignItems: 'center', minHeight: 54, gap: 14 },
  rule: { height: 1, marginLeft: 28 },
  dot: { width: 14, height: 14, borderRadius: 7, borderWidth: 4 },
  endDot: { borderColor: theme.alert },
  here: { flex: 1, paddingVertical: 9 },
  lineText: { fontSize: 17, fontWeight: '600' },
  input: { flex: 1, alignSelf: 'stretch', minHeight: 50, paddingRight: 12, fontSize: 17, fontWeight: '500' },
  picked: { flex: 1, alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', gap: 12 },
  pickedName: { flex: 1 },
  body: { paddingTop: 16, paddingBottom: 24 },
  cards: { paddingHorizontal: 16 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, marginHorizontal: 20, borderBottomWidth: 1 },
  rowMain: { flex: 1, minHeight: 64, justifyContent: 'center', paddingVertical: 10, gap: 1 },
  rowTitle: { fontSize: 17, fontWeight: '600' },
  buses: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44, paddingLeft: 12 },
  busesText: { fontSize: 15, fontWeight: '600' },
  heading: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 2, fontSize: 19, fontWeight: '700' },
  message: { marginHorizontal: 20, marginVertical: 12, fontSize: 16 },
});
