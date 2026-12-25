import { router } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { formatKm, inSingapore, nearestStops, planReward, stops, theme } from '@transport/shared';
import type { BusStop, Collection, PlaceResult, Point, TripPlan } from '@transport/shared';
import { api } from '../../api';
import { useAddress } from '../../hooks/useAddress';
import { useDeviceLocation } from '../../hooks/useDeviceLocation';
import { usePalette } from '../../hooks/usePalette';
import { questStore } from '../../hooks/useQuest';
import { calmCase, createRequestGate, localStopResults, shouldSearchPlaces, stopAsPlace } from '../../lib/search';
import { offerablePlans, shouldReplan } from '../../lib/tripPlanner';
import { AlertBanner } from '../AlertBanner';
import { NoticeBanner } from '../NoticeBanner';
import { Appear, Reveal } from '../ui/Appear';
import { BackLink, Button } from '../ui/Button';
import { BusIcon, Icon } from '../ui/Icons';
import { Note } from '../ui/Note';
import { Press } from '../ui/Press';
import { PulseDot } from '../ui/PulseDot';
import { Stage } from '../ui/Stage';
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
  // Where to start, when it is not where the phone is.
  const [start, setStart] = useState<PlaceResult | null>(null);
  const [changingStart, setChangingStart] = useState(false);
  // Goes up with each start picked, to move on to the destination.
  const [starts, setStarts] = useState(0);
  const [place, setPlace] = useState<PlaceResult | null>(null);
  const [fromQuery, setFromQuery] = useState('');
  const [toQuery, setToQuery] = useState('');
  const [search, setSearch] = useState<Search>({ status: 'idle' });
  const [chosen, setChosen] = useState<TripPlan | null>(null);
  const [retry, setRetry] = useState(0);
  const [startFailed, setStartFailed] = useState(false);
  const gate = useRef(createRequestGate()).current;

  // A picked start wins over the device position.
  const from: Point | null = start ?? device ?? null;
  const fromRef = useRef(from);
  fromRef.current = from;
  // Search again when the start changes kind; moves of the device position are checked below.
  const fromKey = start ? `${start.lat},${start.lng}` : device ? 'device' : null;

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

  // The rider has moved since the last search, or was found more closely: search again. This closes an open plan, so
  // it then takes a bigger move.
  // Must stay below the search effect, so a search it has just started is not repeated.
  useEffect(() => {
    if (!start && place && device && shouldReplan(searchedFrom.current, device, chosen ? 0.3 : 0.05)) setRetry((n) => n + 1);
  }, [device]);

  // Start stays pressable: the store waits for storage itself, and ignores a second start.
  const startTrip = async (plan: TripPlan, to: string) => {
    setStartFailed(false);
    await onStart(plan, to, Date.now());
    if (!questStore.getTrip()) setStartFailed(true);
  };

  // The trip opened stays drawn while its page leaves.
  const [opened, setOpened] = useState<{ plan: TripPlan; to: PlaceResult } | null>(null);
  if (chosen && place && opened?.plan !== chosen) setOpened({ plan: chosen, to: place });
  const detail = () => (opened ? (
    <PlanDetail
      plan={opened.plan}
      reward={planReward(opened.plan, collection)}
      from={start ? placeName(start) : 'Your location'}
      address={start ? null : address}
      to={placeName(opened.to)}
      location={device && state === 'ask' ? 'granted' : state}
      failed={startFailed}
      onAllowLocation={() => void request()}
      onBack={() => setChosen(null)}
      onStart={() => void startTrip(opened.plan, placeName(opened.to))}
    />
  ) : null);

  /** null: from where the phone is. */
  const pickStart = (pl: PlaceResult | null) => {
    setStart(pl);
    setChangingStart(false);
    setFromQuery('');
    setStarts((n) => n + 1);
  };
  const pickPlace = (pl: PlaceResult) => {
    setPlace(pl);
    setToQuery('');
  };
  const choosingStart = changingStart || (!start && device === null);

  // What the fields ask for shows below them.
  const body = () => {
    if (changingStart || (choosingStart && fromQuery.trim())) {
      return (
        <>
          {device ? (
            <Result title="Your location" detail={address ?? 'Where your phone is now'} onPress={() => pickStart(null)} />
          ) : null}
          {fromQuery.trim() ? <PlaceResults query={fromQuery} onPick={pickStart} />
            : device && inSingapore(device) ? <NearbyStarts from={device} onPick={pickStart} />
              : <Note text="Starting from where? Type a place or bus stop." />}
        </>
      );
    }
    if (!place && toQuery.trim()) return <PlaceResults query={toQuery} onPick={pickPlace} />;
    if (!place) return <Note text="Where are we off to? 👀 Type a place or bus stop." />;
    if (choosingStart) return <Note text="Choose where to start from." />;
    if (search.status === 'error') {
      return (
        <Note boxed title="Couldn't find trips" text="Check your connection, then try again.">
          <Button small label="Try again" onPress={() => setRetry((n) => n + 1)} />
        </Note>
      );
    }
    if (search.status !== 'done') return search.status === 'searching' ? <Note text="Finding trips…" /> : null;
    if (search.plans.length === 0) return <Note boxed title="No trips found" text="That one's got us stumped 🤔 Try a nearby place." />;
    return (
      <View style={styles.cards}>
        {search.plans.map((plan, i) => (
          <Appear key={i} from={16} delay={Math.min(i, 5) * 50}>
            <PlanCard
              plan={plan}
              collection={collection}
              onPress={() => {
                setStartFailed(false);
                setChosen(plan);
              }}
            />
          </Appear>
        ))}
      </View>
    );
  };

  // Trips are cards, which need a page to lie on.
  const cards = !choosingStart && place !== null && search.status === 'done' && search.plans.length > 0;
  const edge = cards ? 16 : 20;

  const list = () => (
    <View style={[styles.fill, { backgroundColor: p.bg }]}>
      <Reveal from={0} pointerEvents="none" style={StyleSheet.absoluteFill}>
        {cards ? <View style={[styles.fill, { backgroundColor: p.page }]} /> : null}
      </Reveal>
      <View style={{ paddingHorizontal: edge }}>
        <BackLink label="Quest" onPress={onClose} />
        <View style={[styles.box, cards ? { backgroundColor: p.card, boxShadow: `0 1px 0 ${p.edge}` } : { backgroundColor: p.panel }]}>
          <View style={styles.line}>
            <View style={[styles.dot, { borderColor: p.mute }]} />
            {choosingStart ? (
              <Field label="Where from?" placeholder="Stop name, number or place" value={fromQuery} onChange={setFromQuery} autoFocus={changingStart} />
            ) : (
              <Start
                name={start ? placeName(start) : device ? 'Your location' : 'Finding your location…'}
                detail={start || !device ? null : state === 'imprecise' ? 'Not exact: Precise Location is off' : address}
                onChange={() => setChangingStart(true)}
              />
            )}
          </View>
          <View style={[styles.rule, { backgroundColor: p.line }]} />
          <View style={styles.line}>
            <View style={[styles.dot, styles.endDot]} />
            {place ? (
              <Picked label="To" name={placeName(place)} onClear={() => setPlace(null)} />
            ) : (
              <Field
                key={starts}
                label="Where to?"
                value={toQuery}
                onChange={setToQuery}
                autoFocus
                onFocus={() => {
                  setChangingStart(false);
                  setFromQuery('');
                }}
              />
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
        <NoticeBanner onPage={cards} style={{ marginHorizontal: edge }} />
        {body()}
      </ScrollView>
    </View>
  );

  return (
    <Stage
      id={chosen && place ? 'detail' : 'list'}
      move={(_, to) => (to === 'detail' ? 'push' : 'pop')}
      render={(shown) => (shown === 'detail' ? detail() : list())}
    />
  );
}

/** Where the trip starts. A tap changes it. */
function Start({ name, detail, onChange }: { name: string; detail: string | null; onChange(): void }) {
  const p = usePalette();
  return (
    <Press
      onPress={onChange}
      accessibilityRole="button"
      accessibilityLabel={`From: ${name}${detail ? `, ${detail}` : ''}. Change`}
      style={styles.picked}
    >
      <View style={styles.here}>
        <Text style={[styles.lineText, { color: p.ink }]} numberOfLines={1}>{name}</Text>
        {detail ? <Text style={{ color: p.mute, fontSize: 15 }} numberOfLines={1}>{detail}</Text> : null}
      </View>
      <Text style={[styles.change, { color: p.mute }]}>Change</Text>
    </Press>
  );
}

function Picked({ label, name, onClear }: { label: string; name: string; onClear(): void }) {
  const p = usePalette();
  return (
    <Press
      onPress={onClear}
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${name}. Change`}
      style={styles.picked}
    >
      <Text style={[styles.lineText, styles.pickedName, { color: p.ink }]} numberOfLines={1}>{name}</Text>
      <Icon name="x" size={20} color={p.mute} />
    </Press>
  );
}

export function Field({ label, placeholder = label, value, autoFocus, onChange, onFocus }: {
  label: string; placeholder?: string; value: string; autoFocus?: boolean; onChange(q: string): void; onFocus?(): void;
}) {
  const p = usePalette();
  return (
    <TextInput
      value={value}
      onChangeText={onChange}
      onFocus={onFocus}
      placeholder={placeholder}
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
      <Press onPress={onPress} accessibilityRole="button" style={styles.rowMain}>
        <Text style={[styles.rowTitle, { color: p.ink }]}>{title}</Text>
        <Text style={{ color: p.mute, fontSize: 15 }}>{detail}</Text>
      </Press>
      {onBuses ? (
        <Press
          onPress={onBuses}
          accessibilityRole="button"
          accessibilityLabel={`Buses at ${title}`}
          style={styles.buses}
        >
          <BusIcon size={20} color={p.ink} />
          <Text style={[styles.busesText, { color: p.ink }]}>Buses</Text>
        </Press>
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

const NEAR_STARTS = 5;

/** The stops closest to the phone, to start from one of them. The nearest stands out. */
function NearbyStarts({ from, onPick }: { from: Point; onPick(pl: PlaceResult): void }) {
  const p = usePalette();
  const { lat, lng } = from;
  const near = useMemo(() => nearestStops(stops, { lat, lng }, NEAR_STARTS), [lat, lng]);
  return (
    <Appear>
      <View style={styles.nearHeading}>
        <PulseDot />
        <Text accessibilityRole="header" style={[styles.nearTitle, { color: p.ink }]}>Stops near you</Text>
      </View>
      {near.map((s, i) => {
        const nearest = i === 0;
        return (
          <Press
            key={s.code}
            onPress={() => onPick(stopAsPlace(s))}
            accessibilityRole="button"
            accessibilityLabel={`${nearest ? 'Nearest: ' : ''}${s.name}, stop ${s.code}, ${s.road}, ${formatKm(s.km)} away`}
            style={[styles.near, nearest ? [styles.nearest, { backgroundColor: p.panel }] : { borderBottomColor: p.line }]}
          >
            <View style={styles.nearMain}>
              <Text style={[styles.rowTitle, nearest && styles.nearestName, { color: p.ink }]}>{s.name}</Text>
              <Text style={{ color: p.mute, fontSize: 15 }}>Stop {s.code}, {s.road}</Text>
            </View>
            <View style={styles.nearEnd}>
              {nearest ? (
                <View style={[styles.tag, { backgroundColor: p.ink }]}>
                  <Text style={[styles.tagText, { color: p.bg }]}>Nearest</Text>
                </View>
              ) : null}
              <Text style={{ color: p.mute, fontSize: 15 }}>{formatKm(s.km)}</Text>
            </View>
          </Press>
        );
      })}
    </Appear>
  );
}

/** Places and bus stops matching what was typed. */
function PlaceResults({ query, onPick }: { query: string; onPick(pl: PlaceResult): void }) {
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
  change: { fontSize: 15, fontWeight: '600' },
  body: { paddingTop: 16, paddingBottom: 24 },
  cards: { paddingHorizontal: 16 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, marginHorizontal: 20, borderBottomWidth: 1 },
  rowMain: { flex: 1, minHeight: 64, justifyContent: 'center', paddingVertical: 10, gap: 1 },
  rowTitle: { fontSize: 17, fontWeight: '600' },
  buses: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44, paddingLeft: 12 },
  busesText: { fontSize: 15, fontWeight: '600' },
  heading: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 2, fontSize: 19, fontWeight: '700' },
  nearHeading: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 24, paddingTop: 20, paddingBottom: 10 },
  nearTitle: { fontSize: 19, fontWeight: '700' },
  near: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 64, marginHorizontal: 20, paddingVertical: 10, borderBottomWidth: 1 },
  // Reaches out past the others, so the names still line up.
  nearest: { marginHorizontal: 6, paddingHorizontal: 14, borderRadius: 10, borderBottomWidth: 0 },
  nearMain: { flex: 1, gap: 1 },
  nearestName: { fontWeight: '700' },
  nearEnd: { alignItems: 'flex-end', gap: 4 },
  tag: { paddingHorizontal: 10, paddingVertical: 2, borderRadius: 999 },
  tagText: { fontSize: 13, fontWeight: '600' },
  message: { marginHorizontal: 20, marginVertical: 12, fontSize: 16 },
});
