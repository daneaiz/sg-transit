import { router } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View, useColorScheme } from 'react-native';
import { theme } from '@transport/shared';
import type { BusStop, Collection, PlaceResult, Point, TripPlan } from '@transport/shared';
import { api } from '../../api';
import { useDeviceLocation } from '../../hooks/useDeviceLocation';
import { usePullRefresh } from '../../hooks/usePullRefresh';
import { questStore } from '../../hooks/useQuest';
import { createRequestGate, localStopResults, shouldSearchPlaces, stopAsPlace } from '../../lib/search';
import { offerablePlans, shouldReplan } from '../../lib/tripPlanner';
import { AlertBanner } from '../AlertBanner';
import { StopSections } from '../StopSections';
import { PlanCard } from './PlanCard';
import { PlanDetail } from './PlanDetail';

const DEBOUNCE_MS = 300;

type Search = { status: 'idle' | 'searching' | 'error' } | { status: 'done'; plans: TripPlan[] };

type Props = {
  collection: Collection;
  onStart(plan: TripPlan, to: string, now: number): Promise<void>;
  /** Starts the bundled sample trip: a sped-up pretend ride that saves no points. */
  onSample(now: number): Promise<void>;
};

const placeName = (pl: PlaceResult) => pl.building || pl.address;

export function Planner({ collection, onStart, onSample }: Props) {
  const p = useColorScheme() === 'dark' ? theme.dark : theme.light;
  const { device, locate, state, request } = useDeviceLocation();
  const [stop, setStop] = useState<BusStop | null>(null);
  const [place, setPlace] = useState<PlaceResult | null>(null);
  const [fromQuery, setFromQuery] = useState('');
  const [toQuery, setToQuery] = useState('');
  const [refreshToken, setRefreshToken] = useState(0);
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

  const { refreshing, onRefresh } = usePullRefresh(async () => {
    setRefreshToken((t) => t + 1);
    await locate(true);
  });

  if (chosen && place) {
    return (
      <ScrollView style={{ backgroundColor: p.bg }}>
        <AlertBanner />
        <PlanDetail
          plan={chosen}
          to={placeName(place)}
          location={device && state === 'ask' ? 'granted' : state}
          onAllowLocation={() => void request()}
          onBack={() => setChosen(null)}
          onStart={() => void startTrip(chosen, placeName(place))}
        />
        {startFailed && <Text style={[styles.message, { color: p.ink }]}>Couldn&apos;t start the trip. Try again.</Text>}
      </ScrollView>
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

  // What the fields ask for takes the place of the stop sections.
  const body = () => {
    if (choosingStart && fromQuery.trim()) return <StartResults query={fromQuery} onPick={pickStart} />;
    if (!place && toQuery.trim()) return <DestinationResults query={toQuery} onPick={pickPlace} />;
    if (place) {
      return (
        <>
          {choosingStart && (
            <Text style={[styles.message, { color: p.mute }]}>Choose a stop to start from.</Text>
          )}
          {search.status === 'searching' && (
            <Text style={[styles.message, { color: p.mute }]}>Searching for trips…</Text>
          )}
          {search.status === 'error' && (
            <View>
              <Text style={[styles.message, { color: p.ink }]}>Couldn&apos;t find trips.</Text>
              <Pressable onPress={() => setRetry((n) => n + 1)} accessibilityRole="button" style={styles.retry}>
                <Text style={styles.retryText}>Retry</Text>
              </Pressable>
            </View>
          )}
          {search.status === 'done' && search.plans.length === 0 && (
            <Text style={[styles.message, { color: p.mute }]}>No trips found. Try a nearby place.</Text>
          )}
          {search.status === 'done' &&
            search.plans.map((plan, i) => (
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
        </>
      );
    }
    return (
      <>
        <StopSections from={stop ?? device} refreshToken={refreshToken} />
        {/* No trip is under way while the planner shows. */}
        <Pressable onPress={() => void onSample(Date.now())} accessibilityRole="button" style={styles.sample}>
          <Text style={[styles.sampleText, { color: p.ink }]}>Try a sample trip</Text>
        </Pressable>
      </>
    );
  };

  return (
    <View style={styles.fill}>
      <View style={styles.top}>
        <View style={[styles.card, { backgroundColor: p.bg }]}>
          <View style={[styles.line, styles.firstLine, { borderColor: p.line }]}>
            <View style={[styles.dot, styles.startDot, { borderColor: p.ink }]} />
            {stop ? (
              <Picked label="From" name={stop.name} onClear={() => setStop(null)} />
            ) : choosingStart ? (
              <Field label="Choose a stop to start from" value={fromQuery} onChange={setFromQuery} />
            ) : (
              <Text style={[styles.lineText, { color: device ? p.ink : p.mute }]}>
                {device ? 'Your location' : 'Finding your location…'}
              </Text>
            )}
          </View>
          <View style={styles.line}>
            <View style={[styles.dot, styles.endDot]} />
            {place ? (
              <Picked label="To" name={placeName(place)} onClear={() => setPlace(null)} />
            ) : (
              <Field label="Where to?" value={toQuery} onChange={setToQuery} strong />
            )}
          </View>
        </View>
      </View>
      <ScrollView
        style={styles.fill}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        automaticallyAdjustKeyboardInsets
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        <AlertBanner />
        {body()}
      </ScrollView>
    </View>
  );
}

function Picked({ label, name, onClear }: { label: string; name: string; onClear(): void }) {
  const p = useColorScheme() === 'dark' ? theme.dark : theme.light;
  return (
    <Pressable
      onPress={onClear}
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${name}. Change`}
      style={styles.picked}
    >
      <Text style={[styles.lineText, { color: p.ink }]} numberOfLines={1}>{name}</Text>
      <Text style={{ color: p.mute, fontSize: 17 }}>✕</Text>
    </Pressable>
  );
}

function Field({ label, value, strong, onChange }: {
  label: string; value: string; strong?: boolean; onChange(q: string): void;
}) {
  const p = useColorScheme() === 'dark' ? theme.dark : theme.light;
  return (
    <TextInput
      value={value}
      onChangeText={onChange}
      placeholder={label}
      placeholderTextColor={p.mute}
      autoCorrect={false}
      autoCapitalize="none"
      clearButtonMode="while-editing"
      returnKeyType="search"
      accessibilityLabel={label}
      style={[styles.input, strong && styles.strong, { color: p.ink }]}
    />
  );
}

/** `onBuses` adds a button that opens the stop instead of picking it. */
function Result({ title, detail, onPress, onBuses }: {
  title: string; detail: string; onPress(): void; onBuses?(): void;
}) {
  const p = useColorScheme() === 'dark' ? theme.dark : theme.light;
  return (
    <View style={[styles.row, { borderColor: p.line }]}>
      <Pressable onPress={onPress} accessibilityRole="button" style={styles.rowMain}>
        <Text style={[styles.rowTitle, { color: p.ink }]}>{title}</Text>
        <Text style={{ color: p.mute }}>{detail}</Text>
      </Pressable>
      {onBuses ? (
        <Pressable
          onPress={onBuses}
          accessibilityRole="button"
          accessibilityLabel={`Buses at ${title}`}
          style={[styles.buses, { borderColor: p.mute }]}
        >
          <Text style={[styles.busesText, { color: p.ink }]}>Buses</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

function StartResults({ query, onPick }: { query: string; onPick(s: BusStop): void }) {
  const p = useColorScheme() === 'dark' ? theme.dark : theme.light;
  const results = useMemo(() => localStopResults(query), [query]);
  if (results.length === 0) return <Text style={[styles.message, { color: p.mute }]}>No stops found.</Text>;
  return results.map((s) => (
    <Result key={s.code} title={s.name} detail={`${s.code} · ${s.road}`} onPress={() => onPick(s)} />
  ));
}

function DestinationResults({ query, onPick }: { query: string; onPick(pl: PlaceResult): void }) {
  const p = useColorScheme() === 'dark' ? theme.dark : theme.light;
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
          detail={pl.address}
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
          detail={`${s.code} · ${s.road}`}
          onPress={() => onPick(stopAsPlace(s))}
          onBuses={() => router.push(`/stop/${s.code}`)}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  top: { paddingHorizontal: 16, paddingTop: 4, paddingBottom: 16, backgroundColor: theme.accent },
  card: { borderRadius: theme.radius },
  line: { flexDirection: 'row', alignItems: 'center', minHeight: 56, paddingLeft: 14, gap: 14 },
  firstLine: { borderBottomWidth: StyleSheet.hairlineWidth },
  dot: { width: 14, height: 14, borderRadius: 7 },
  startDot: { borderWidth: 3 },
  endDot: { backgroundColor: theme.highlight },
  lineText: { flex: 1, fontSize: 17 },
  input: { flex: 1, alignSelf: 'stretch', minHeight: 56, paddingRight: 12, fontSize: 17 },
  strong: { fontSize: 19, fontWeight: '700' },
  picked: { flex: 1, alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', gap: 12, paddingRight: 16 },
  row: {
    flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  rowMain: { flex: 1, minHeight: 60, justifyContent: 'center', paddingVertical: 10 },
  rowTitle: { fontSize: 16, fontWeight: '600' },
  buses: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 14, borderWidth: 1, borderRadius: theme.radius },
  busesText: { fontSize: 15, fontWeight: '700' },
  heading: { paddingHorizontal: 16, paddingTop: 16, paddingBottom: 4, fontSize: 18, fontWeight: '800' },
  message: { marginHorizontal: 16, marginVertical: 12 },
  retry: {
    alignSelf: 'flex-start',
    marginHorizontal: 16,
    backgroundColor: theme.accent,
    borderRadius: theme.radius,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  retryText: { color: theme.onAccent, fontWeight: '700' },
  sample: { alignSelf: 'flex-start', marginHorizontal: 16, marginVertical: 12, minHeight: 44, justifyContent: 'center' },
  sampleText: { fontSize: 16, fontWeight: '600', textDecorationLine: 'underline' },
});
