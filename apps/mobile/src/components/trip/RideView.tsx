import Constants, { ExecutionEnvironment } from 'expo-constants';
import { router } from 'expo-router';
import { useCallback, useEffect, useRef, useState, type ComponentType } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  boardingStep, directionStep, farStep, gateSide, couldCut, isRide, lineColor, otherWalk, otherWay, pointAtKm, theme,
  type ActiveTrip, type BoardingState, type DirectionState, type FarState, type Fix, type TripLeg,
} from '@transport/shared';
import { useAppActive } from '../../hooks/useAppActive';
import { useCatchBus } from '../../hooks/useCatchBus';
import { onGateNews } from '../../hooks/useGates';
import { useNotice } from '../../hooks/useNotice';
import { useNow } from '../../hooks/useNow';
import { usePalette } from '../../hooks/usePalette';
import { questStore, useQuest } from '../../hooks/useQuest';
import { useSampleLocation } from '../../hooks/useSampleLocation';
import { useToast } from '../../hooks/useToast';
import { useTripClock } from '../../hooks/useTripClock';
import { useTripLocation } from '../../hooks/useTripLocation';
import {
  arrivedLabel, atStop, atWalkStart, advanceLabel, boardHint, boardingGate, boardingLeg, changingTrains, currentKm, endTripBody, farNotice, findingStop, followBearing, guessing, guessKm, guessNote, kmRidden, mapLabels, passedLines, placeOnFoot, rideButtons, rideSummary, stopIsNext,
  timelineStops, tripLit, walkOver, wayNotice,
} from '../../lib/rideView';
import { walkLeft } from '../../lib/catchBus';
import { lightApp } from '../../lib/flavour';
import { play } from '../../lib/sounds';
import { DRAWER, firstShown } from '../../lib/stopDrawer';
import { legLabel } from '../../lib/tripPlanner';
import { NoticeBanner } from '../NoticeBanner';
import { Appear, Reveal } from '../ui/Appear';
import { Button } from '../ui/Button';
import { Confirm } from '../ui/Confirm';
import { Fold } from '../ui/Fold';
import { FootFade } from '../ui/FootFade';
import { Icon, ShortcutIcon, StopSignIcon } from '../ui/Icons';
import { LoadingDots } from '../ui/Loading';
import { LegPlate, Plate } from '../ui/Plate';
import { Press } from '../ui/Press';
import { Text } from '../ui/Text';
import { Time } from '../ui/Time';
import { BoardButton } from './BoardButton';
import { LocationBanner } from './LocationBanner';
import { OtherBuses } from './OtherBuses';
import { JourneyTimeline } from './JourneyTimeline';
import { StopDrawer } from './StopDrawer';
import { ROW, StopRows, StopTimeline } from './StopTimeline';
import { Toast } from './Toast';
import { TripNotice } from './TripNotice';
import type { TripMapProps } from './TripMap';

// Expo Go has no MapLibre native code, and importing MapLibre there crashes at load: list only there.
const inExpoGo = Constants.executionEnvironment === ExecutionEnvironment.StoreClient;
const TripMap: ComponentType<TripMapProps> | null = inExpoGo
  ? null
  : // eslint-disable-next-line @typescript-eslint/no-require-imports
    require('./TripMap').default;

/**
 * The machine's clock: catches the time estimate up, ends walks and expires old trips. A sample trip, 12 times
 * faster, ticks every second so stops underground tick by smoothly.
 */
const TICK_MS = 5000;
/** The boarding gate's clock, so a lost fix can still count as going underground. Local only. */
const BOARDING_MS = 1000;

const waitingVehicle = (t: ActiveTrip) => t.plan.legs[t.leg].mode !== 'walk' && t.legs[t.leg].status === 'waiting';

export function RideView() {
  const p = usePalette();
  const insets = useSafeAreaInsets();
  const { trip: live, collection, dispatch, lastToast, clearToast } = useQuest();
  // Once it ends, the trip stays drawn while this screen leaves.
  const [trip, setTrip] = useState(live);
  if (live && live !== trip) setTrip(live);
  const before = useRef(live);
  useEffect(() => {
    if (live && stopIsNext(before.current, live)) play('next');
    before.current = live;
  }, [live]);
  // Every time on this screen comes from the trip's clock: virtual time throughout a sample trip.
  const sample = trip?.sample === true;
  const { now: clockNow } = useTripClock(trip);
  const [now, setNow] = useState(clockNow);
  // Asking whether to end the trip, and the answer.
  const [ending, setEnding] = useState<'no' | 'ask' | 'stay' | 'end'>('no');
  // The drawer of other stops and buses, over everything here. It rises to where the header ends.
  const [buses, setBuses] = useState<'closed' | 'open' | 'closing'>('closed');
  const [headerEnd, setHeaderEnd] = useState(0);
  /** The height of the map and the drawer of stops over it. */
  const [room, setRoom] = useState(0);
  const [wasUrgent, setWasUrgent] = useState(false);
  // The boarding gate for the leg it was started on (the waiting vehicle leg, or the one after the walk under way);
  // a new leg starts it afresh.
  const [boarding, setBoarding] = useState<{ leg: number; s: BoardingState }>({ leg: -1, s: {} });
  // Whether the bus is being caught the wrong way, for the leg it was judged on.
  const [way, setWay] = useState<{ leg: TripLeg | null; s: DirectionState }>({ leg: null, s: {} });
  // Whether the rider is somewhere else altogether, as when the trip was left running.
  const [far, setFar] = useState<FarState>({});
  // For the no-fix fallback: since when fixes have been expected (the leg became current, or the app came back to
  // the foreground, as watching stops in the background), and when the last fix of any kind arrived.
  // A sample's waiting vehicle leg pauses at its stop from then too.
  const appActive = useAppActive();
  const [since, setSince] = useState(() => ({ leg: trip?.leg ?? -1, active: appActive, at: clockNow() }));
  const [lastFixAt, setLastFixAt] = useState<number | null>(null);
  if (trip && (since.leg !== trip.leg || since.active !== appActive)) {
    const at = clockNow();
    setSince({ leg: trip.leg, active: appActive, at });
    if (appActive && !since.active) {
      setLastFixAt(null);
      setNow(at);
    }
  }
  // Both always called, so the hook order never changes; a sample never starts the real watch.
  const realLocation = useTripLocation(!sample);
  const sampleLocation = useSampleLocation(sample, trip, clockNow, since.at);
  const location = sample ? sampleLocation : realLocation;
  const { fix, state } = location;

  const gateNews = useToast();
  useEffect(() => onGateNews(gateNews.say), [gateNews.say]);

  const onBusesClosed = useCallback(() => setBuses('closed'), []);

  const stepBoarding = useCallback((f: Fix | null, at: number) => {
    const t = questStore.getTrip();
    const target = t && boardingLeg(t);
    if (!t || target === null) return;
    const leg = t.plan.legs[target];
    setBoarding((b) => ({ leg: target, s: boardingStep(b.leg === target ? b.s : {}, leg, f, at) }));
  }, []);

  // Evidence found on the walk to the vehicle: the walk is over, and the board button works with that evidence.
  const endWalk = trip !== null && walkOver(trip, boarding.leg, boarding.s.evidence);
  useEffect(() => {
    if (endWalk) void dispatch({ type: 'endWalk', now: clockNow() });
  }, [endWalk, dispatch, clockNow]);

  useEffect(() => {
    void dispatch({ type: 'tick', now: clockNow() }); // catch up at once after the app was closed
    const tick = setInterval(() => void dispatch({ type: 'tick', now: clockNow() }), sample ? BOARDING_MS : TICK_MS);
    const clock = setInterval(() => {
      const at = clockNow();
      setNow(at);
      stepBoarding(null, at);
    }, BOARDING_MS);
    return () => {
      clearInterval(tick);
      clearInterval(clock);
    };
  }, [dispatch, stepBoarding, clockNow, sample]);

  useEffect(() => {
    if (!fix) return;
    const at = clockNow();
    setLastFixAt(at);
    void dispatch({ type: 'fix', fix, now: at });
    stepBoarding(fix, at);
    // A sample's pretend bus never goes the wrong way, nor its rider.
    const t = questStore.getTrip();
    if (!t || t.sample) return;
    setFar((s) => farStep(s, t, fix, at));
    const current = t.plan.legs[t.leg];
    const { status: legStatus, startedAt } = t.legs[t.leg];
    setWay((w) => ({
      leg: current,
      s: directionStep(w.leg === current ? w.s : {}, current, fix, at, legStatus === 'waiting' ? undefined : startedAt),
    }));
  }, [fix, dispatch, stepBoarding, clockNow]);

  // The bus to catch: the one waited for, or after the walk under way. A sample has no live times.
  const target = trip && !sample ? boardingLeg(trip) : null;
  const toCatch = trip && target !== null && trip.plan.legs[target].mode === 'bus' ? trip.plan.legs[target] : null;
  const next = useCatchBus(toCatch, trip && target !== trip.leg ? walkLeft(trip.plan.legs[trip.leg], currentKm(trip, now)) : 0);

  if (!trip) return null;

  const leg = trip.plan.legs[trip.leg];
  const gate = boarding.leg === trip.leg ? boarding.s : {};
  const boardGate = boardingGate({
    location: state, waiting: waitingVehicle(trip), evidence: gate.evidence, lastFixAt, since: since.at, now,
    movingUnproven: gate.movingUnprovenAt !== undefined,
    train: leg.mode === 'mrt', inStation: gate.inStation, changing: changingTrains(trip),
  });
  const granted = state === 'granted' && !boardGate.noFixes;
  const arrived = arrivedLabel(trip);
  const summary = rideSummary(trip, collection, boardGate.ready);
  const buttons = rideButtons(trip, now);
  // In a tunnel the train moves on by the time, until location is back. So does a walk.
  const guess = guessing(trip, now);
  const km = guess ? guessKm(trip, now) : currentKm(trip, now);
  const marker = placeOnFoot(trip, fix, now) ?? pointAtKm(leg, km);
  // No destination: the rider says when it ends, and it can be called off before boarding.
  const ride = isRide(trip);
  const finding = findingStop(granted, lastFixAt, since.at, now);
  const endHere = () => void dispatch({ type: 'endHere', now: clockNow() });
  const color = leg.mode === 'mrt' ? lineColor(leg.service) : leg.mode === 'bus' ? p.ink : p.mute;
  const status = trip.legs[trip.leg].status;
  const riding = leg.mode !== 'walk' && status === 'riding';
  const waitingFor = toCatch === leg;
  const passed = passedLines(trip, km);
  const lit = tripLit(trip);

  const other = way.leg === leg && (way.s.wrongSide || way.s.wrongWay) ? otherWay(leg) : null;
  const away = granted && far.km !== undefined && !far.quiet ? farNotice(far.km) : null;
  // Nothing else matters from far away.
  const notice = away ?? (other && wayNotice(leg, other.legs[0], way.s));

  // The bus moving off, or being the wrong one, needs the buttons the drawer covers.
  const urgent = (waitingVehicle(trip) && gate.evidence !== undefined) || !!notice;
  if (urgent !== wasUrgent) {
    setWasUrgent(urgent);
    if (urgent && buses === 'open') setBuses('closing');
  }

  // Only the end of the trip that is not a stop can be in an estate.
  const side = leg.mode === 'walk' && !sample && TripMap ? gateSide(trip.plan, trip.leg) : null;
  const askGate = !away && side !== null && couldCut(leg);
  const swapped = side && otherWalk(leg);
  const swapWalk = () => {
    if (swapped) void dispatch({ type: 'changeWalk', leg: trip.leg, walk: swapped, now: clockNow() });
  };
  const addGate = () => {
    const [a, b] = [leg.stops[0], leg.stops[leg.stops.length - 1]];
    router.push({ pathname: '/add-gate', params: { lat: (a.lat + b.lat) / 2, lng: (a.lng + b.lng) / 2 } });
  };

  const goOtherWay = async () => {
    if (!other) return;
    await dispatch({ type: 'changeRide', plan: other });
    // Seen riding off along the other route: that is boarding it. Ignored when already boarded.
    if (way.s.wrongWay && way.s.away) await dispatch({ type: 'board', at: way.s.away.at, evidence: 'moving' });
  };

  const board = () =>
    void dispatch({ type: 'board', at: boardGate.at ?? clockNow(), evidence: boardGate.evidence });

  // A walk has no stops of its own: what comes after it says more.
  const stops = leg.mode === 'walk' ? [] : timelineStops(trip, collection);
  const timeline = { stops, color, riding, earning: !trip.noPoints, guess, at: atStop(trip, now) };
  const ahead = leg.mode === 'walk' ? (
    <JourneyTimeline
      legs={trip.plan.legs.slice(trip.leg)}
      from={trip.leg === 0 ? 'Start' : leg.stops[0].name}
      to={trip.to}
      now={atWalkStart(trip, fix, now) ? 'here' : guess ? 'guess' : 'next'}
    />
  ) : <StopRows {...timeline} />;

  return (
    <View style={[styles.fill, { backgroundColor: p.bg, paddingTop: insets.top }]}>
      <View
        style={styles.header}
        onLayout={(e) => setHeaderEnd(e.nativeEvent.layout.y + e.nativeEvent.layout.height)}
      >
        <View style={styles.headerTop}>
          {leg.mode === 'walk'
            ? (
              <View style={styles.walk}>
                <Text style={[styles.walkText, { color: p.mute }]} numberOfLines={1}>{legLabel(leg)}</Text>
                <Reveal from={0} style={styles.shrinks}>{toCatch && next.label ? <CatchTime service={toCatch.service} label={next.label} old={next.old} /> : null}</Reveal>
              </View>
            )
            : <LegPlate leg={leg} size={leg.mode === 'mrt' ? 'medium' : 'big'} />}
          {leg.mode === 'walk' ? null : (
            <Text style={[styles.towards, { color: p.mute }]} numberOfLines={1}>to {leg.towards}</Text>
          )}
          <Press
            onPress={() => setBuses('open')}
            accessibilityRole="button"
            accessibilityLabel="Other buses"
            accessibilityState={{ expanded: buses === 'open' }}
            style={[styles.round, { backgroundColor: p.panel }]}
          >
            <StopSignIcon size={21} color={p.ink} />
          </Press>
          {/* A ride with no destination has its own buttons to end it. */}
          {ride ? null : (
            <Press
              onPress={() => setEnding('ask')}
              accessibilityRole="button"
              accessibilityLabel="End trip"
              style={[styles.round, { backgroundColor: p.panel }]}
            >
              <Icon name="log-out" size={20} color={p.ink} />
            </Press>
          )}
        </View>
        <Appear key={summary.nextName} from={10}>
          <Text accessibilityRole="header" style={[styles.next, { color: p.ink }]} numberOfLines={1}>{summary.nextName}</Text>
        </Appear>
        <View style={styles.headerRow}>
          <Text style={[styles.nextLabel, { color: p.mute }]}>{summary.nextLabel}{sample ? ', sample trip' : ''}</Text>
          {waitingFor
            ? <BoardTime {...next} />
            : lightApp ? null : <Text style={[styles.soFar, { color: p.ink }]}>{summary.pointsSoFar} XP so far</Text>}
        </View>
      </View>

      {waitingFor ? <NoticeBanner style={styles.maintenance} /> : null}

      {/* Below the header, over the top of the map. */}
      <View style={styles.toastLayer} pointerEvents="none">
        <Toast toast={lastToast} onGone={clearToast} />
        <Toast navy toast={gateNews.toast} onGone={gateNews.clear} />
      </View>
      {TripMap ? (
        <View style={styles.stage} onLayout={(e) => setRoom(e.nativeEvent.layout.height)}>
          <View style={styles.map}>
            <TripMap
              plan={trip.plan}
              legIndex={trip.leg}
              waiting={waitingVehicle(trip)}
              marker={marker}
              bearing={followBearing(leg, km, fix, now)}
              passed={passed}
              lit={lit}
              labels={mapLabels(trip)}
              note={guess ? guessNote(state, leg.mode === 'walk') : null}
              // Seen setting off with the bus: the next one is not for them.
              bus={gate.evidence ? null : next.coming}
              km={kmRidden(trip, km)}
              foot={DRAWER.radius}
            />
          </View>
          <StopDrawer key={trip.leg} room={room} from={firstShown(stops.findIndex((s) => s.current), stops.length) * ROW}>
            <Appear from={0} style={leg.mode === 'walk' ? styles.journeyInDrawer : styles.stops}>{ahead}</Appear>
          </StopDrawer>
          <FootFade />
        </View>
      ) : (
        <>
          {guess ? <Text style={[styles.note, { color: p.mute, backgroundColor: p.panel }]}>{guessNote(state, leg.mode === 'walk')}</Text> : null}
          <Appear key={trip.leg} from={0} style={styles.fill}>
            {leg.mode === 'walk'
              ? <ScrollView style={styles.fill} contentContainerStyle={styles.journey}>{ahead}</ScrollView>
              : <StopTimeline {...timeline} />}
          </Appear>
        </>
      )}

      <View style={[styles.actions, { paddingBottom: insets.bottom + 10 }]}>
        {sample ? null : <LocationBanner state={boardGate.noFixes ? 'denied' : state} onAllow={location.request} />}
        <Fold>{notice ? <TripNotice {...notice} onPress={() => (away ? setEnding('ask') : void goOtherWay())} /> : null}</Fold>
        <Fold already={askGate}>{askGate ? (
          <Press sinks onPress={addGate} accessibilityRole="button" style={[styles.gate, { backgroundColor: p.panel }]}>
            <ShortcutIcon size={24} color={p.ink} />
            <View style={styles.gateWords}>
              <Text style={[styles.gateAsk, { color: p.ink }]}>Know a shorter way?</Text>
              <Text style={[styles.gateWhy, { color: p.mute }]}>Show us where you cut through.</Text>
            </View>
            <Icon name="chevron-right" size={18} color={p.ink} />
          </Press>
        ) : null}</Fold>
        <Fold already={!!swapped}>{swapped ? (
          <Button plain label={leg.gate ? 'Shortcut blocked? Walk the long way' : 'Use your shortcut after all'} onPress={swapWalk} />
        ) : null}</Fold>
        {/* The banner says so too, unless the trip started without location and has it now. */}
        {!lightApp && trip.noPoints && state === 'granted' && !boardGate.noFixes
          ? <Text style={[styles.hint, styles.noPoints, { color: p.mute }]}>Location was off, so this trip earns no XP.</Text>
          : null}
        {summary.boardText !== null ? (
          <>
            <BoardButton
              key={trip.leg}
              label={summary.boardText}
              ready={summary.boardEnabled}
              hint={!summary.boardEnabled && granted ? boardHint(leg) : null}
              onPress={board}
            />
            {ride ? <Button plain label="Cancel ride" onPress={endHere} /> : null}
          </>
        ) : null}
        {/* Only the end of the trip is the main thing to do: a stop on the way is also noticed by itself. */}
        {arrived ? (
          <Appear key={trip.leg} from={12}>
            <Button label={arrived} plain={trip.leg < trip.plan.legs.length - 1} onPress={() => void dispatch({ type: 'arrived', now: clockNow() })} />
          </Appear>
        ) : null}
        {buttons.riding ? (
          <Appear from={12}>
            {ride ? (
              <>
                <Button label={finding ? 'Finding your stop' : 'I got off'} disabled={finding} after={finding ? <LoadingDots color={p.mute} /> : null} onPress={endHere} />
                <Text style={[styles.hint, styles.lock, { color: p.mute }]}>Lock your phone, enjoy the view, tap when you get off.</Text>
              </>
            ) : null}
            {buttons.showMyStop ? (
              <Button label="This is my stop" onPress={() => void dispatch({ type: 'myStop', now: clockNow() })} />
            ) : null}
            {/* Left out until it can be used, unless it would leave the rider with no button at all. */}
            {buttons.canNext || (!ride && !buttons.showMyStop) ? (
              <Button
                label={advanceLabel(leg)}
                disabled={!buttons.canNext}
                plain={ride || buttons.showMyStop}
                onPress={() => void dispatch({ type: 'nextStop', now: clockNow() })}
              />
            ) : null}
            {__DEV__ ? <Button plain label="Fast-forward" onPress={() => void dispatch({ type: 'devAdvance' })} /> : null}
          </Appear>
        ) : null}
      </View>

      {ending === 'no' ? null : (
        <EndTrip
          points={summary.pointsSoFar}
          to={trip.to}
          // The trip may end by itself meanwhile.
          closing={ending !== 'ask' || !live}
          onStay={() => {
            setEnding('stay');
            // They know, and go on with it.
            if (far.km !== undefined) setFar({ ...far, quiet: true });
          }}
          onEnd={() => setEnding('end')}
          onClose={() => {
            setEnding('no');
            if (ending === 'end' && live) endHere();
          }}
        />
      )}

      {buses === 'closed' ? null : (
        <OtherBuses
          below={headerEnd}
          closing={buses === 'closing'}
          onClosed={onBusesClosed}
        />
      )}
    </View>
  );
}

/** On the walk to a bus: which one can be caught, and when it comes. */
function CatchTime({ service, label, old }: { service: string; label: string; old: boolean }) {
  const p = usePalette();
  const arriving = label === 'Arr';
  return (
    <View style={styles.catch} accessible accessibilityLabel={`Bus ${service} ${arriving ? 'is arriving' : `in ${label}`}`}>
      <Plate label={service} size="small" faint={old} />
      {arriving ? <Time strong size="medium" label={label} old={old} /> : (
        <Text style={[styles.catchTime, { color: old ? p.mute : p === theme.dark ? theme.comingPale : theme.coming }]} numberOfLines={1}>in {label}</Text>
      )}
    </View>
  );
}

/** When the bus to board comes, or that this is not known. Dots until asked. */
function BoardTime({ label, old, loading }: { label: string | null; old: boolean; loading: boolean }) {
  const p = usePalette();
  const now = useNow();
  const notice = useNotice(now);
  if (label) return <Time strong size="big" label={label} old={old} />;
  if (loading) return <View accessible accessibilityLabel="Loading bus time"><LoadingDots /></View>;
  // The banner about maintenance already says that trips still work.
  const said = notice?.on && !notice.hidden;
  return <Text style={[styles.noTime, { color: p.mute }]}>{said ? 'No live time' : 'No live time. Your trip still works.'}</Text>;
}

/** Asks before ending the trip. Its words hold still while it leaves. */
function EndTrip({ points, to, closing, onStay, onEnd, onClose }: {
  points: number; to: string; closing: boolean; onStay(): void; onEnd(): void; onClose(): void;
}) {
  const [body] = useState(() => endTripBody(points, to));
  return (
    <Confirm
      name="end trip"
      title="End trip here?"
      body={body}
      stay="Keep going"
      go="End trip"
      closing={closing}
      onStay={onStay}
      onGo={onEnd}
      onClose={onClose}
    />
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  maintenance: { marginHorizontal: 20 },
  toastLayer: { height: 0, zIndex: 1, elevation: 1 },
  header: { paddingHorizontal: 20, paddingTop: 6, paddingBottom: 12, zIndex: 2, elevation: 2 },
  headerTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, minHeight: 28 },
  towards: { flex: 1, fontSize: 18 },
  walk: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 14 },
  walkText: { fontSize: 18 },
  shrinks: { flexShrink: 1 },
  catch: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  catchTime: { flexShrink: 1, fontSize: 18, lineHeight: 24, fontWeight: '700', fontVariant: ['tabular-nums'] },
  next: { marginTop: 12, fontSize: 32, lineHeight: 38, fontWeight: '700' },
  nextLabel: { fontSize: 18 },
  noTime: { flexShrink: 1, fontSize: 16, textAlign: 'right' },
  soFar: { fontSize: 16, fontWeight: '700', fontVariant: ['tabular-nums'] },
  round: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  // The closed drawer goes on below it.
  stage: { flex: 1, overflow: 'hidden' },
  // Reaches behind the drawer's round corners.
  map: { position: 'absolute', left: 0, right: 0, top: 0, bottom: DRAWER.closed - DRAWER.radius },
  note: { paddingHorizontal: 20, paddingVertical: 12, fontSize: 15, lineHeight: 20 },
  stops: { paddingHorizontal: 20 },
  journeyInDrawer: { paddingHorizontal: 20, paddingTop: 6 },
  journey: { paddingHorizontal: 20, paddingVertical: 14 },
  actions: { paddingHorizontal: 20, paddingTop: 10 },
  gate: { flexDirection: 'row', alignItems: 'center', gap: 14, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 13 },
  gateWords: { flex: 1, gap: 1 },
  gateAsk: { fontSize: 17, fontWeight: '600' },
  gateWhy: { fontSize: 15 },
  hint: { marginTop: 8, textAlign: 'center', fontSize: 15 },
  lock: { fontSize: 14 },
  noPoints: { marginTop: 0, marginBottom: 10 },
});
