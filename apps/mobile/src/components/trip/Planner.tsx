import { router } from 'expo-router';
import { useEffect, useMemo, useRef, useState, type Ref } from 'react';
import { Keyboard, ScrollView, StyleSheet, View, type TextInputInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { distanceKm, formatKm, inSingapore, nearestStops, planReward, stops, theme } from '@transport/shared';
import type { BusStop, Collection, PlaceResult, Point, TripPlan } from '@transport/shared';
import { api, ServerError } from '../../api';
import { useAddress } from '../../hooks/useAddress';
import { useDeviceLocation } from '../../hooks/useDeviceLocation';
import { usePalette } from '../../hooks/usePalette';
import { questStore } from '../../hooks/useQuest';
import { tripPlans } from '../../hooks/useGates';
import { recentPlaces } from '../../hooks/useRecentPlaces';
import { useRough } from '../../hooks/useRough';
import { savedPlaces, savedText, togglePlace, useSavedList } from '../../hooks/useSaved';
import { useToast } from '../../hooks/useToast';
import { knock } from '../../lib/haptics';
import { lightApp } from '../../lib/flavour';
import { leaveText } from '../../lib/leaveTime';
import { isRough } from '../../lib/locationCheck';
import { picker, PLAN_LINERS, QUEST_LINERS } from '../../lib/liners';
import { NUMBERS_FROM } from '../../lib/mapLayers';
import { nightWords } from '../../lib/nightTrips';
import { placeKey } from '../../lib/savedThings';
import { tooClose } from '../../lib/recentPlaces';
import { calmCase, createRequestGate, placeName, localStopResults, shouldSearchPlaces, stopAsPlace } from '../../lib/search';
import { play } from '../../lib/sounds';
import { closestPicked } from '../../lib/stationMap';
import { offerablePlans, shouldReplan } from '../../lib/tripPlanner';
import { AlertBanner } from '../AlertBanner';
import { NoticeBanner } from '../NoticeBanner';
import { Appear, Reveal } from '../ui/Appear';
import { Button } from '../ui/Button';
import { Fold } from '../ui/Fold';
import { BusIcon, Icon, StopSignIcon } from '../ui/Icons';
import { LoadingLine, LoadingNote } from '../ui/Loading';
import { Note } from '../ui/Note';
import { Press } from '../ui/Press';
import { SectionHead } from '../ui/SectionHead';
import { PulseDot } from '../ui/PulseDot';
import { SaveButton } from '../ui/SaveButton';
import { Stage } from '../ui/Stage';
import { Text, TextInput } from '../ui/Text';
import { canPickOnMap, PickOnMap } from './PickOnMap';
import { PlanCard } from './PlanCard';
import { PlanDetail } from './PlanDetail';
import { Toast } from './Toast';
import { RoughNote, Row, StopChoice, WhereTo } from './WhereTo';

const DEBOUNCE_MS = 300;
const pickLiner = picker(lightApp ? PLAN_LINERS : QUEST_LINERS);
/** A stop further than this is not worth naming as the one nearby. */
const NEAR_KM = 1;

// The box with the start and the destination.
const BOX_PAD = 2;
const LINE = 54;
const RULE = 1;
const DOT = 14;
const ARROW_GAP = 5;
const ARROW_DOT = 2;
const ARROW_PITCH = 6;

type Search =
  | { status: 'idle' | 'searching' }
  /** reached: the server was, but had no answer. */
  | { status: 'error'; reached: boolean }
  /** night: nothing runs at that time, and the plans are the first ones after it. */
  | { status: 'done'; plans: TripPlan[]; night?: number };

type Props = {
  /** Opens on this trip, already looking it up. from null: from where the phone is. */
  going?: { from: PlaceResult | null; to: PlaceResult };
  /** Opened to plan for later, not to leave now. */
  ahead: boolean;
  collection: Collection;
  /** ends: where it is from and to, as picked. from null: where the phone is. */
  onStart(plan: TripPlan, to: string, now: number, ends: { from: PlaceResult | null; to: PlaceResult }): Promise<void>;
  onClose(): void;
  /** A trip was saved for later. */
  onSaved(): void;
};

/** The keyboard still comes up by itself if the phone is found this soon after opening. Later, it would only get in the way. */
const KEYBOARD_MS = 2000;
/** Both ends of the trip are searched for in the same way. */
const PLACEHOLDER = 'Place, bus stop or postal code';

export function Planner({ going, ahead, collection, onStart, onClose, onSaved }: Props) {
  const p = usePalette();
  const insets = useSafeAreaInsets();
  const { device, locate, state, request } = useDeviceLocation();
  // Where to start, when it is not where the phone is.
  const [start, setStart] = useState<PlaceResult | null>(going?.from ?? null);
  const [changingStart, setChangingStart] = useState(false);
  // Goes up with each start picked, to move on to the destination.
  const [starts, setStarts] = useState(0);
  const [place, setPlace] = useState<PlaceResult | null>(going?.to ?? null);
  const [fromQuery, setFromQuery] = useState('');
  const [toQuery, setToQuery] = useState('');
  // The end being picked on the map. It stays known while the map leaves.
  const [mapEnd, setMapEnd] = useState<'start' | 'destination'>('start');
  const [mapOpen, setMapOpen] = useState(false);
  const [liner] = useState(pickLiner);
  const [search, setSearch] = useState<Search>({ status: 'idle' });
  const [chosen, setChosen] = useState<TripPlan | null>(null);
  const [retry, setRetry] = useState(0);
  const [startFailed, setStartFailed] = useState(false);
  // Of the two lines in the box, for the arrow between their circles.
  const [startHeight, setStartHeight] = useState(LINE);
  const [endHeight, setEndHeight] = useState(LINE);
  const gate = useRef(createRequestGate()).current;
  const { toast, say, clear } = useToast();

  // A picked start wins over the device position.
  const from: Point | null = start ?? device ?? null;
  const fromRef = useRef(from);
  fromRef.current = from;
  // Search again when the start changes kind; moves of the device position are checked below.
  const fromKey = start ? `${start.lat},${start.lng}` : device ? 'device' : null;

  // Too far out to name a building or a stop. Precise Location being off has its own words.
  const rough = useRough(!start && !!device && state !== 'imprecise' && isRough(device.accuracy));
  const found = useAddress(device, rough !== 'sure');
  const address = rough === 'sure' ? found : rough === 'rough' && found ? `Somewhere near ${found}` : null;

  // Heard and felt as the rider's address first comes up in the box: only then, not each time it changes on the way.
  const located = address !== null && state !== 'imprecise';
  const inView = !start && !changingStart && !chosen && !mapOpen;
  const announced = useRef(false);
  useEffect(() => {
    if (!located || announced.current) return;
    announced.current = true;
    if (inView) {
      knock();
      play('pin');
    }
  }, [located, inView]);

  // The keyboard would cover the stops to pick from, so it waits for a position that is good enough.
  const settled = device === null || (!!device && rough === 'sure');
  const [keyboard] = useState(settled);
  const [openedAt] = useState(() => Date.now());
  const toField = useRef<TextInputInstance>(null);
  // Asked for: the destination was tapped, or a start was picked.
  const [toOpen, setToOpen] = useState(false);
  useEffect(() => {
    if (settled && !keyboard && Date.now() - openedAt < KEYBOARD_MS) toField.current?.focus();
  }, [settled, keyboard, openedAt]);

  // An approximate position can be nearest to the wrong stop.
  const near = !start && device && inSingapore(device) && state !== 'imprecise' && rough === 'sure' ? device : null;
  const nearLat = near?.lat;
  const nearLng = near?.lng;
  const nearStop = useMemo(() => {
    if (nearLat === undefined || nearLng === undefined) return null;
    const [s] = nearestStops(stops, { lat: nearLat, lng: nearLng }, 1);
    return s && s.km <= NEAR_KM ? s : null;
  }, [nearLat, nearLng]);

  /** Where the pin is when the map opens to pick a start. */
  const nearCode = nearStop?.code;
  const startsAt = useMemo(
    () => (start ? closestPicked(start, NUMBERS_FROM) : nearCode !== undefined ? { stop: nearCode } : null),
    [start, nearCode],
  );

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
    tripPlans(origin, place).then(
      ({ plans, later = [] }) => {
        if (!isCurrent()) return;
        const now = offerablePlans(plans);
        const first = offerablePlans(later).filter((l) => l.leaveAt !== undefined);
        setSearch(now.length > 0 || first.length === 0
          ? { status: 'done', plans: now }
          : { status: 'done', plans: first, night: Date.now() });
      },
      (e: unknown) => {
        if (isCurrent()) setSearch({ status: 'error', reached: e instanceof ServerError });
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
  const startTrip = async (plan: TripPlan, to: PlaceResult) => {
    setStartFailed(false);
    await onStart(plan, placeName(to), Date.now(), { from: start, to });
    if (!questStore.getTrip()) setStartFailed(true);
  };

  const night = search.status === 'done' ? search.night : undefined;
  // The trip opened stays drawn while its page leaves.
  const [opened, setOpened] = useState<{ plan: TripPlan; to: PlaceResult; later?: number } | null>(null);
  if (chosen && place && opened?.plan !== chosen) {
    setOpened({ plan: chosen, to: place, later: night === undefined ? undefined : chosen.leaveAt });
  }
  const detail = () => (opened ? (
    <PlanDetail
      plan={opened.plan}
      reward={planReward(opened.plan, collection)}
      start={start}
      address={start ? null : address}
      end={opened.to}
      location={device && state === 'ask' ? 'granted' : state}
      later={opened.later}
      failed={startFailed}
      onAllowLocation={() => void request()}
      onBack={() => setChosen(null)}
      onStart={() => void startTrip(opened.plan, opened.to)}
      onSaved={onSaved}
    />
  ) : null);

  const openMap = (end: 'start' | 'destination') => {
    Keyboard.dismiss();
    // Closing the map comes back to the same box.
    setChangingStart(end === 'start');
    setMapEnd(end);
    setMapOpen(true);
  };
  const closeMap = () => {
    // A message on the map would show again on the list.
    clear();
    setMapOpen(false);
  };
  const pickedOnMap = (pl: PlaceResult) => {
    if (mapEnd === 'start' ? pickStart(pl) : pickPlace(pl)) closeMap();
  };

  /** For the search on the map. Which stops are near is left out while the phone's place is a guess. */
  const onMap = (query: string, onPick: (pl: PlaceResult) => void) => {
    if (query.trim()) return <PlaceResults query={query} onPick={onPick} />;
    return device && inSingapore(device) && state !== 'imprecise' && !isRough(device.accuracy)
      ? <NearbyStarts from={device} onPick={onPick} />
      : <Note text="Type a place, bus stop or postal code." />;
  };

  /** Turns down a trip too short to make, and says so. */
  const tooShort = (a: Point | null, b: Point | null) => {
    const short = tooClose(a, b);
    if (short) say(lightApp ? 'That’s close enough to walk 👀' : 'Distance too short to be a quest');
    return short;
  };
  /** null: from where the phone is. false: not picked. */
  const pickStart = (pl: PlaceResult | null): boolean => {
    if (tooShort(pl ?? near, place)) return false;
    setStart(pl);
    setChangingStart(false);
    setFromQuery('');
    setStarts((n) => n + 1);
    return true;
  };
  /** false: not picked. */
  const pickPlace = (pl: PlaceResult): boolean => {
    if (tooShort(start ?? near, pl)) return false;
    void recentPlaces.add(pl);
    setPlace(pl);
    setToQuery('');
    return true;
  };
  const roughAt = rough === 'rough' && device && inSingapore(device) ? device : null;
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
            : roughAt ? <StopChoice at={roughAt} onPick={(s) => pickStart(stopAsPlace(s))} />
            : device && inSingapore(device) ? <NearbyStarts from={device} onPick={pickStart} />
              : <Note text="Starting from where? Type a place or bus stop." />}
        </>
      );
    }
    if (!place && toQuery.trim()) return <PlaceResults query={toQuery} onPick={pickPlace} say={say} />;
    if (!place && roughAt && !toOpen) {
      return (
        <>
          <RoughNote />
          <StopChoice at={roughAt} onPick={(s) => pickStart(stopAsPlace(s))} />
        </>
      );
    }
    if (!place) return <WhereTo from={start ?? near} liner={liner} onPick={pickPlace} />;
    if (choosingStart) return <Note text="Choose where to start from." />;
    if (search.status === 'error') {
      return (
        <Note
          boxed title="Couldn't find trips"
          text={search.reached ? "Trip planning isn't working right now. Try again in a bit." : 'Check your connection, then try again.'}
        >
          <Button small label="Try again" onPress={() => setRetry((n) => n + 1)} />
        </Note>
      );
    }
    if (search.status !== 'done') return search.status === 'searching' ? <LoadingNote text="Finding trips" /> : null;
    if (search.plans.length === 0) return <Note boxed title="No trips found" text="That one's got us stumped 🤔 Try a nearby place." />;
    const words = night === undefined ? null : nightWords(placeName(place), search.plans[0].leaveAt!, night);
    return (
      <View style={styles.cards}>
        {words ? (
          <Appear style={styles.night}>
            <Text accessibilityRole="header" style={[styles.nightTitle, { color: p.ink }]}>{words.title}</Text>
            <Text style={[styles.nightText, { color: p.mute }]}>{words.text}</Text>
          </Appear>
        ) : null}
        {search.plans.map((plan, i) => (
          <Appear key={i} from={16} delay={Math.min(i, 5) * 50}>
            <PlanCard
              plan={plan}
              leave={night === undefined ? undefined : leaveText(plan.leaveAt!, night)}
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
        <View style={[styles.top, { paddingTop: insets.top + 12 }]}>
          <Text accessibilityRole="header" style={[styles.title, { color: p.ink }]}>{lightApp ? 'Plan a trip' : ahead ? 'Plan a trip quest' : 'Start a trip quest'}</Text>
          <Press
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel="Close"
            style={[styles.close, { backgroundColor: cards ? p.card : p.panel }]}
          >
            <Icon name="x" size={22} color={p.ink} />
          </Press>
        </View>
        <View style={[styles.box, cards ? { backgroundColor: p.card, boxShadow: `0 1px 0 ${p.edge}` } : { backgroundColor: p.panel }]}>
          <WayArrow length={(startHeight + endHeight) / 2 + RULE - DOT - 2 * ARROW_GAP} top={BOX_PAD + (startHeight + DOT) / 2 + ARROW_GAP} />
          <View style={styles.line} onLayout={(e) => setStartHeight(e.nativeEvent.layout.height)}>
            <View style={[styles.dot, { borderColor: p.mute }]} />
            {choosingStart ? (
              <Field label="Where from?" placeholder={PLACEHOLDER} value={fromQuery} onChange={setFromQuery} autoFocus={changingStart} onMap={canPickOnMap ? () => openMap('start') : undefined} />
            ) : (
              <Start
                name={start ? placeName(start) : 'Your location'}
                finding={!start && (!device || rough === 'finding')}
                detail={start || !device ? null : state === 'imprecise' ? 'Not exact: Precise Location is off' : address}
                // Trips can set off from another stop, so it would look out of place over them.
                stop={cards ? null : nearStop}
                onChange={() => setChangingStart(true)}
              />
            )}
          </View>
          <View style={[styles.rule, { backgroundColor: p.line }]} />
          <View style={styles.line} onLayout={(e) => setEndHeight(e.nativeEvent.layout.height)}>
            <View style={[styles.dot, styles.endDot]} />
            {place ? (
              <Picked label="To" name={placeName(place)} onClear={() => setPlace(null)} />
            ) : (
              <Field
                key={starts}
                label="Where to?"
                placeholder={PLACEHOLDER}
                value={toQuery}
                onChange={setToQuery}
                onMap={canPickOnMap ? () => openMap('destination') : undefined}
                ref={toField}
                // Back from the map while changing the start, the box above has the keyboard.
                autoFocus={!changingStart && (keyboard || starts > 0 || toOpen)}
                onFocus={() => {
                  setToOpen(true);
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
        {roughAt && place && !changingStart ? <RoughNote onPage={cards} onPickStop={() => setChangingStart(true)} /> : null}
        {body()}
      </ScrollView>
      <Toast low inset={insets.bottom} toast={toast} onGone={clear} />
    </View>
  );

  return (
    <Stage
      id={mapOpen ? 'map' : chosen && place ? 'detail' : 'list'}
      move={(from, to) => (to === 'map' ? 'rise' : from === 'map' ? 'sink' : to === 'detail' ? 'push' : 'pop')}
      render={(shown) => (shown === 'map' ? (
        <PickOnMap end={mapEnd} first={mapEnd === 'start' ? startsAt : null} me={device ?? null} location={state} onLocate={() => locate(true)} onPick={pickedOnMap} onClose={closeMap} search={{ placeholder: PLACEHOLDER, results: onMap }} toast={toast} onToastGone={clear} />
      ) : shown === 'detail' ? detail() : list())}
    />
  );
}

/** The dotted arrow from the start's circle down to the destination's. */
function WayArrow({ length, top }: { length: number; top: number }) {
  const p = usePalette();
  const dots = Math.max(1, Math.floor((length - 6) / ARROW_PITCH));
  return (
    <View pointerEvents="none" style={[styles.way, { top, height: length }]}>
      <View style={styles.wayDots}>
        {Array.from({ length: dots }, (_, i) => <View key={i} style={[styles.wayDot, { backgroundColor: p.mute }]} />)}
      </View>
      <View style={[styles.wayHead, { borderColor: p.mute }]} />
    </View>
  );
}

/** Where the trip starts, with the bus stop closest to it when that is the phone's position. A tap changes it. */
function Start({ name, finding, detail, stop, onChange }: {
  name: string; /** The phone's position is not known yet. */ finding: boolean; detail: string | null; stop: (BusStop & { km: number }) | null; onChange(): void;
}) {
  const p = usePalette();
  return (
    <Press
      onPress={onChange}
      accessibilityRole="button"
      accessibilityLabel={`From: ${name}${finding ? ', finding your exact spot' : ''}${detail ? `, ${detail}` : ''}${stop ? `, nearest stop ${stop.name}, ${formatKm(stop.km)} away` : ''}. Change`}
      style={styles.picked}
    >
      <View style={styles.here}>
        <Text style={[styles.lineText, { color: p.ink }]} numberOfLines={1}>{name}</Text>
        <Fold>{finding ? <LoadingLine small text="Finding your exact spot" /> : null}</Fold>
        <Fold>{detail ? <Text style={{ color: p.mute, fontSize: 15 }} numberOfLines={1}>{detail}</Text> : null}</Fold>
        <Fold>
          {stop ? (
            <View style={styles.hereStop}>
              <StopSignIcon size={18} color={p.ink} />
              <Text style={[styles.hereStopName, { color: p.ink }]} numberOfLines={1}>{stop.name}</Text>
              <Text style={{ color: p.mute, fontSize: 15 }}>{formatKm(stop.km)}</Text>
            </View>
          ) : null}
        </Fold>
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

export function Field({ ref, label, placeholder = label, value, autoFocus, onChange, onFocus, onMap }: {
  ref?: Ref<TextInputInstance>; label: string; placeholder?: string; value: string; autoFocus?: boolean; onChange(q: string): void; onFocus?(): void;
  /** Adds a button to pick on a map instead, while there is nothing typed yet. */
  onMap?(): void;
}) {
  const p = usePalette();
  const [focused, setFocused] = useState(false);
  const input = (
    <TextInput
      ref={ref}
      value={value}
      onChangeText={onChange}
      onFocus={() => {
        setFocused(true);
        onFocus?.();
      }}
      onBlur={() => setFocused(false)}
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
  if (!onMap) return input;
  return (
    <View style={styles.withMap}>
      {input}
      {/* Where the button to clear what is typed comes later. */}
      <Reveal from={0} style={styles.mapButton}>
        {focused && value === '' ? (
          <Press onPress={onMap} accessibilityRole="button" accessibilityLabel="Pick on the map" style={styles.mapPress}>
            <Icon name="map" size={21} color={p.ink} />
          </Press>
        ) : null}
      </Reveal>
    </View>
  );
}

/** `onBuses` adds a button that opens the stop instead of picking it. */
function Result({ title, detail, onPress, onBuses, save }: {
  title: string; detail: string; onPress(): void; onBuses?(): void; save?: { on: boolean; onToggle(): void };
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
      {save ? <SaveButton name={title} on={save.on} onPress={save.onToggle} /> : null}
    </View>
  );
}

export function StopResults({ query, from, onPick }: { query: string; /** Where distances are from. */ from?: Point | null; onPick(s: BusStop): void }) {
  const results = useMemo(() => localStopResults(query), [query]);
  if (results.length === 0) return <Note title="No stops found" text="Try part of the stop's name, or its 5-digit number." />;
  return results.map((s) => (
    <Row key={s.code} title={s.name} detail={`Stop ${s.code}, ${s.road}`} far={from ? formatKm(distanceKm(s, from)) : undefined} onPress={() => onPick(s)} />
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
      <SectionHead title="Stops near you" lead={<PulseDot />} style={styles.nearHeading} />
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

const SEARCHING = 'Searching';

/**
 * Places and bus stops matching what was typed. `say` adds a bookmark to each place, and is told what it did. Without
 * onPick they are only for saving, so there are no stops, and a tap anywhere on a place saves it.
 */
export function PlaceResults({ query, onPick, say }: { query: string; onPick?(pl: PlaceResult): void; say?(text: string): void }) {
  const p = usePalette();
  const { items: saved } = useSavedList(savedPlaces);
  const isSaved = (pl: PlaceResult) => saved.some((s) => placeKey(s.place) === placeKey(pl));
  const toggle = async (pl: PlaceResult) => {
    const on = !isSaved(pl);
    if (await togglePlace(pl)) say?.(savedText(placeName(pl), on));
  };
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
      setMessage(SEARCHING);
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
        <SectionHead title="Places" icon="map-pin" />
      ) : null}
      {message === SEARCHING ? <LoadingLine text={message} style={styles.searching} />
        : message ? <Text style={[styles.message, { color: p.mute }]}>{message}</Text> : null}
      {places.map((pl, i) => (
        <Result
          key={`${pl.postcode}-${pl.lat}-${pl.lng}-${i}`}
          title={placeName(pl)}
          detail={calmCase(pl.address)}
          onPress={() => (onPick ? onPick(pl) : void toggle(pl))}
          save={say && { on: isSaved(pl), onToggle: () => void toggle(pl) }}
        />
      ))}
      {onPick && stopResults.length > 0 ? (
        <SectionHead title="Bus stops" icon="stop sign" style={places.length > 0 || message ? styles.heading : undefined} />
      ) : null}
      {onPick && stopResults.map((s) => (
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
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingBottom: 12 },
  title: { flexShrink: 1, fontSize: 26, lineHeight: 32, fontWeight: '700' },
  close: { width: 44, height: 44, marginVertical: -3, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  fill: { flex: 1 },
  box: { marginTop: 4, paddingHorizontal: 16, paddingVertical: BOX_PAD, borderRadius: 10 },
  line: { flexDirection: 'row', alignItems: 'center', minHeight: LINE, gap: 14 },
  way: { position: 'absolute', left: 16, width: DOT, alignItems: 'center', opacity: 0.65 },
  wayDots: { flex: 1, justifyContent: 'space-between' },
  wayDot: { width: ARROW_DOT, height: ARROW_DOT, borderRadius: ARROW_DOT / 2 },
  // The corner of a square, turned to point down.
  wayHead: { width: 7, height: 7, marginBottom: 1, borderRightWidth: 1.25, borderBottomWidth: 1.25, transform: [{ rotate: '45deg' }] },
  rule: { height: RULE, marginLeft: 28 },
  dot: { width: DOT, height: DOT, borderRadius: DOT / 2, borderWidth: 4 },
  endDot: { borderColor: theme.alert },
  here: { flex: 1, paddingVertical: 9 },
  hereStop: { flexDirection: 'row', alignItems: 'center', gap: 7, paddingTop: 6 },
  hereStopName: { flexShrink: 1, fontSize: 15, fontWeight: '600' },
  lineText: { fontSize: 17, fontWeight: '600' },
  input: { flex: 1, alignSelf: 'stretch', minHeight: 50, paddingRight: 12, fontSize: 17, fontWeight: '500' },
  withMap: { flex: 1, alignSelf: 'stretch', flexDirection: 'row' },
  // Its icon lines up with the end of the line below.
  mapButton: { position: 'absolute', right: -11, top: 0, bottom: 0, justifyContent: 'center' },
  mapPress: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  picked: { flex: 1, alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', gap: 12 },
  pickedName: { flex: 1 },
  change: { fontSize: 15, fontWeight: '600' },
  body: { paddingTop: 16, paddingBottom: 24 },
  cards: { paddingHorizontal: 16 },
  night: { gap: 4, paddingTop: 4, paddingBottom: 16 },
  nightTitle: { fontSize: 20, fontWeight: '700' },
  nightText: { fontSize: 16, lineHeight: 22 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, borderBottomWidth: 1 },
  rowMain: { flex: 1, minHeight: 64, justifyContent: 'center', paddingVertical: 10, gap: 1 },
  rowTitle: { fontSize: 17, fontWeight: '600' },
  buses: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44, paddingLeft: 12 },
  busesText: { fontSize: 15, fontWeight: '600' },
  heading: { paddingTop: 20 },
  nearHeading: { paddingTop: 20, paddingBottom: 6 },
  near: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 64, paddingHorizontal: 20, paddingVertical: 10, borderBottomWidth: 1 },
  // Reaches out past the others, so the names still line up.
  nearest: { marginHorizontal: 6, paddingHorizontal: 14, borderRadius: 10, borderBottomWidth: 0 },
  nearMain: { flex: 1, gap: 1 },
  nearestName: { fontWeight: '700' },
  nearEnd: { alignItems: 'flex-end', gap: 4 },
  tag: { paddingHorizontal: 10, paddingVertical: 2, borderRadius: 999 },
  tagText: { fontSize: 13, fontWeight: '600' },
  message: { marginHorizontal: 20, marginVertical: 12, fontSize: 16 },
  searching: { marginHorizontal: 20, marginVertical: 12 },
});
