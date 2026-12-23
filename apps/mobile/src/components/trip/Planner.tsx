import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View, useColorScheme } from 'react-native';
import { theme } from '@transport/shared';
import type { BusStop, Collection, PlaceResult, Point, TripPlan } from '@transport/shared';
import { api } from '../../api';
import { useAppActive } from '../../hooks/useAppActive';
import { questStore } from '../../hooks/useQuest';
import { useTripLocation } from '../../hooks/useTripLocation';
import { getDeviceLocation } from '../../lib/deviceLocation';
import { createRequestGate, localStopResults, shouldSearchPlaces } from '../../lib/search';
import { offerablePlans, shouldReplan } from '../../lib/tripPlanner';
import { AlertBanner } from '../AlertBanner';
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
  // Permission only: no watch while planning, and nothing prompts until "Allow location".
  const { state, request } = useTripLocation(false);
  // undefined: not looked up yet; null: no position to use.
  const [device, setDevice] = useState<Point | null>();
  const [stop, setStop] = useState<BusStop | null>(null);
  const [place, setPlace] = useState<PlaceResult | null>(null);
  const [search, setSearch] = useState<Search>({ status: 'idle' });
  const [chosen, setChosen] = useState<TripPlan | null>(null);
  const [retry, setRetry] = useState(0);
  const [startFailed, setStartFailed] = useState(false);
  const appActive = useAppActive();
  const gate = useRef(createRequestGate()).current;

  useFocusEffect(
    useCallback(() => {
      if (!appActive) return;
      let stale = false;
      void getDeviceLocation({ ask: false }).then((loc) => {
        // A timed-out refresh keeps the last position, unless permission has gone.
        if (!stale) setDevice((prev) => loc ?? (state === 'denied' ? null : (prev ?? null)));
      });
      return () => {
        stale = true;
      };
    }, [appActive, state]),
  );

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

  return (
    <ScrollView style={{ backgroundColor: p.bg }} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
      <AlertBanner />
      {chosen && place ? (
        <>
          <PlanDetail
            plan={chosen}
            to={placeName(place)}
            location={device && state === 'ask' ? 'granted' : state}
            onAllowLocation={() => void request()}
            onBack={() => setChosen(null)}
            onStart={() => void startTrip(chosen, placeName(place))}
          />
          {startFailed && (
            <Text style={[styles.message, { color: p.ink }]}>Couldn&apos;t start the trip. Try again.</Text>
          )}
        </>
      ) : (
        <>
          {stop ? (
            <Picked label={`From: ${stop.name}`} onClear={() => setStop(null)} />
          ) : device ? (
            <Text style={[styles.message, { color: p.ink }]}>From: Your location</Text>
          ) : device === undefined ? (
            <Text style={[styles.message, { color: p.mute }]}>Finding your location…</Text>
          ) : (
            <StopField onPick={setStop} />
          )}
          {place ? (
            <Picked label={`To: ${placeName(place)}`} onClear={() => setPlace(null)} />
          ) : (
            <PlaceField onPick={setPlace} />
          )}
          {place && !from && device === null && (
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
          {/* No trip is under way while the planner shows. */}
          <Pressable onPress={() => void onSample(Date.now())} accessibilityRole="button" hitSlop={8} style={styles.sample}>
            <Text style={[styles.sampleText, { color: p.ink }]}>Try a sample trip</Text>
          </Pressable>
        </>
      )}
    </ScrollView>
  );
}

function Picked({ label, onClear }: { label: string; onClear(): void }) {
  const p = useColorScheme() === 'dark' ? theme.dark : theme.light;
  return (
    <Pressable
      onPress={onClear}
      accessibilityRole="button"
      accessibilityLabel={`${label}. Change`}
      style={[styles.picked, { backgroundColor: p.panel, borderColor: p.line }]}
    >
      <Text style={{ color: p.ink }}>{label}  ✕</Text>
    </Pressable>
  );
}

function Field({ label, value, onChange }: { label: string; value: string; onChange(q: string): void }) {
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
      style={[styles.input, { color: p.ink, backgroundColor: p.panel, borderColor: p.line }]}
    />
  );
}

function Result({ title, detail, onPress }: { title: string; detail: string; onPress(): void }) {
  const p = useColorScheme() === 'dark' ? theme.dark : theme.light;
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={[styles.row, { borderColor: p.line }]}>
      <Text style={[styles.rowTitle, { color: p.ink }]}>{title}</Text>
      <Text style={{ color: p.mute }}>{detail}</Text>
    </Pressable>
  );
}

function StopField({ onPick }: { onPick(s: BusStop): void }) {
  const [query, setQuery] = useState('');
  const results = useMemo(() => localStopResults(query), [query]);
  return (
    <View>
      <Field label="Choose a stop" value={query} onChange={setQuery} />
      {results.map((s) => (
        <Result key={s.code} title={s.name} detail={`${s.code} · ${s.road}`} onPress={() => onPick(s)} />
      ))}
    </View>
  );
}

function PlaceField({ onPick }: { onPick(pl: PlaceResult): void }) {
  const p = useColorScheme() === 'dark' ? theme.dark : theme.light;
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<PlaceResult[]>([]);
  const [message, setMessage] = useState('');
  const gate = useRef(createRequestGate()).current;

  useEffect(() => {
    const isCurrent = gate.next();
    setResults([]);
    setMessage('');
    if (!shouldSearchPlaces(query)) return;
    const timer = setTimeout(() => {
      setMessage('Searching…');
      api.searchPlaces(query.trim()).then(
        (r) => {
          if (!isCurrent()) return;
          setResults(r.slice(0, 5));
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
      <Field label="Where to?" value={query} onChange={setQuery} />
      {message ? <Text style={[styles.message, { color: p.mute }]}>{message}</Text> : null}
      {results.map((pl, i) => (
        <Result
          key={`${pl.postcode}-${pl.lat}-${pl.lng}-${i}`}
          title={placeName(pl)}
          detail={pl.address}
          onPress={() => onPick(pl)}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  input: {
    marginHorizontal: 12,
    marginVertical: 6,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
    borderWidth: 1,
    borderRadius: theme.radius,
  },
  picked: {
    alignSelf: 'flex-start',
    marginHorizontal: 12,
    marginVertical: 6,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    borderRadius: 999,
  },
  row: { paddingHorizontal: 12, paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth, minHeight: 44 },
  rowTitle: { fontSize: 16, fontWeight: '600' },
  message: { marginHorizontal: 12, marginVertical: 8 },
  retry: {
    alignSelf: 'flex-start',
    marginHorizontal: 12,
    backgroundColor: theme.accent,
    borderRadius: theme.radius,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  retryText: { color: '#fff', fontWeight: '700' },
  sample: { alignSelf: 'flex-start', marginHorizontal: 12, marginVertical: 12, minHeight: 44, justifyContent: 'center' },
  sampleText: { fontSize: 16, fontWeight: '600', textDecorationLine: 'underline' },
});
