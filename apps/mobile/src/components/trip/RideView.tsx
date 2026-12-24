import Constants, { ExecutionEnvironment } from 'expo-constants';
import { useCallback, useEffect, useState, type ComponentType } from 'react';
import { Pressable, StyleSheet, Text, View, useColorScheme } from 'react-native';
import {
  boardingStep, isRide, lineColor, pointAtKm, theme,
  type ActiveTrip, type BoardingState, type Fix,
} from '@transport/shared';
import { useAppActive } from '../../hooks/useAppActive';
import { questStore, useQuest } from '../../hooks/useQuest';
import { useSampleLocation } from '../../hooks/useSampleLocation';
import { useTripClock } from '../../hooks/useTripClock';
import { useTripLocation } from '../../hooks/useTripLocation';
import {
  advanceLabel, boardHint, boardingGate, boardingLeg, currentKm, earnsNothing, findingStop, followBearing, rideButtons, rideSummary,
  timelineStops, UNDERGROUND_NOTE, walkOver,
} from '../../lib/rideView';
import { LegChip } from './LegChip';
import { LocationBanner } from './LocationBanner';
import { StopTimeline } from './StopTimeline';
import { Toast } from './Toast';
import type { TripMapLabel, TripMapProps } from './TripMap';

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
  const p = useColorScheme() === 'dark' ? theme.dark : theme.light;
  const { trip, collection, dispatch, lastToast } = useQuest();
  // Every time on this screen comes from the trip's clock: virtual time throughout a sample trip.
  const sample = trip?.sample === true;
  const { now: clockNow } = useTripClock(trip);
  const [now, setNow] = useState(clockNow);
  const [menu, setMenu] = useState(false);
  // The boarding gate for the leg it was started on (the waiting vehicle leg, or the one after the walk under way);
  // a new leg starts it afresh.
  const [boarding, setBoarding] = useState<{ leg: number; s: BoardingState }>({ leg: -1, s: {} });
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
  }, [fix, dispatch, stepBoarding, clockNow]);

  if (!trip) return null;

  const leg = trip.plan.legs[trip.leg];
  const gate = boarding.leg === trip.leg ? boarding.s : {};
  const boardGate = boardingGate({
    location: state, waiting: waitingVehicle(trip), evidence: gate.evidence, lastFixAt, since: since.at, now,
    movingUnproven: gate.movingUnprovenAt !== undefined,
  });
  const granted = state === 'granted' && !boardGate.noFixes;
  const summary = rideSummary(trip, collection, boardGate.ready);
  const buttons = rideButtons(trip, now);
  const km = currentKm(trip, now);
  const marker = pointAtKm(leg, km);
  // No destination: the rider says when it ends, and it can be called off before boarding.
  const ride = isRide(trip);
  const finding = findingStop(granted, lastFixAt, since.at, now);
  const endHere = () => void dispatch({ type: 'endHere', now: clockNow() });
  const color = leg.mode === 'mrt' ? lineColor(leg.service) : leg.mode === 'bus' ? p.ink : p.mute;

  const board = () =>
    void dispatch({ type: 'board', at: boardGate.at ?? clockNow(), evidence: boardGate.evidence });

  const labels: TripMapLabel[] = [];
  const addLabel = (key: string, name: string, at: { lat: number; lng: number }) => {
    if (!labels.some((l) => l.at.lat === at.lat && l.at.lng === at.lng)) labels.push({ key, name, at });
  };
  if (leg.mode !== 'walk') {
    const next = leg.stops[Math.min(trip.legs[trip.leg].status === 'waiting' ? 0 : trip.legs[trip.leg].reached + 1,
      leg.stops.length - 1)];
    addLabel('next', next.name, next);
  }
  const legEnd = leg.stops[leg.stops.length - 1];
  const lastLeg = trip.plan.legs[trip.plan.legs.length - 1];
  const tripEnd = lastLeg.stops[lastLeg.stops.length - 1];
  if (legEnd) addLabel('leg-end', legEnd.name, legEnd);
  if (tripEnd) addLabel('trip-end', trip.to, tripEnd);

  return (
    <View style={[styles.fill, { backgroundColor: p.bg }]}>
      {sample ? null : <LocationBanner state={boardGate.noFixes ? 'denied' : state} onAllow={location.request} />}

      <View style={[styles.header, { borderBottomColor: p.line }]}>
        <View style={styles.headerTop}>
          <LegChip leg={leg} />
          {sample ? (
            <Text style={[styles.sampleTag, { color: p.ink, borderColor: p.line, backgroundColor: p.panel }]}>
              Sample trip
            </Text>
          ) : null}
          <Text style={[styles.towards, { color: p.mute }]} numberOfLines={1}>
            to {leg.mode === 'walk' && trip.leg === trip.plan.legs.length - 1 ? trip.to : leg.towards}
          </Text>
          {ride ? null : (
            <Pressable
              onPress={() => setMenu(!menu)}
              accessibilityRole="button"
              accessibilityLabel="Trip menu"
              hitSlop={8}
              style={styles.menuButton}
            >
              <Text style={{ color: p.ink, fontSize: 20, fontWeight: '700' }}>⋯</Text>
            </Pressable>
          )}
        </View>
        <Text style={{ color: p.mute }}>{summary.nextLabel}</Text>
        <Text style={[styles.next, { color: p.ink }]} numberOfLines={1}>{summary.nextName}</Text>
        <Text style={{ color: p.ink }}>
          {summary.kmSoFar.toFixed(1)} km · {summary.pointsSoFar} points
        </Text>
        {earnsNothing(trip, state) ? <Text style={{ color: p.mute }}>Turn on location to earn points</Text> : null}
        {menu ? (
          <View style={[styles.menu, { backgroundColor: p.panel, borderColor: p.line }]}>
            <Pressable
              onPress={() => {
                setMenu(false);
                endHere();
              }}
              accessibilityRole="button"
              style={styles.menuItem}
            >
              <Text style={{ color: p.ink, fontWeight: '600' }}>End trip here</Text>
            </Pressable>
          </View>
        ) : null}
      </View>

      {/* Below the header, over the top of the map: the header sits above everything else (zIndex 2). */}
      <View style={styles.toastLayer} pointerEvents="none">
        <Toast text={lastToast} />
      </View>
      {TripMap ? (
        <View style={styles.map}>
          <TripMap
            plan={trip.plan}
            legIndex={trip.leg}
            marker={marker}
            bearing={followBearing(leg, km, fix, now)}
            labels={labels}
          />
        </View>
      ) : null}

      {summary.underground ? (
        <Text style={[styles.note, { color: p.mute, backgroundColor: p.panel }]}>{UNDERGROUND_NOTE}</Text>
      ) : null}

      <View style={TripMap ? styles.timelineWithMap : styles.fill}>
        <StopTimeline stops={timelineStops(trip, collection)} color={color} />
      </View>

      <View style={[styles.actions, { borderTopColor: p.line }]}>
        {summary.boardText !== null ? (
          <>
            <ActionButton label={summary.boardText} enabled={summary.boardEnabled} onPress={board} />
            {!summary.boardEnabled && granted ? (
              <Text style={[styles.hint, { color: p.mute }]}>{boardHint(leg)}</Text>
            ) : null}
            {ride ? <ActionButton label="Cancel ride" enabled secondary onPress={endHere} /> : null}
          </>
        ) : null}
        {buttons.riding ? (
          <>
            {ride ? (
              <>
                <ActionButton label={finding ? 'Finding your stop…' : 'I got off'} enabled={!finding} onPress={endHere} />
                <Text style={[styles.hint, { color: p.mute }]}>
                  You can lock your phone. Open the app when you get off.
                </Text>
              </>
            ) : null}
            {buttons.showMyStop ? (
              <ActionButton
                label="This is my stop"
                enabled
                onPress={() => void dispatch({ type: 'myStop', now: clockNow() })}
              />
            ) : null}
            <ActionButton
              label={advanceLabel(leg)}
              enabled={buttons.canNext}
              secondary={ride || buttons.showMyStop}
              onPress={() => void dispatch({ type: 'nextStop', now: clockNow() })}
            />
            {__DEV__ ? (
              <ActionButton label="Fast-forward" enabled secondary onPress={() => void dispatch({ type: 'devAdvance' })} />
            ) : null}
          </>
        ) : null}
      </View>

    </View>
  );
}

function ActionButton({ label, enabled, secondary, onPress }: {
  label: string; enabled: boolean; secondary?: boolean; onPress(): void;
}) {
  const p = useColorScheme() === 'dark' ? theme.dark : theme.light;
  const fill = secondary ? 'transparent' : enabled ? theme.accent : p.line;
  return (
    <Pressable
      onPress={onPress}
      disabled={!enabled}
      accessibilityRole="button"
      accessibilityState={{ disabled: !enabled }}
      style={[styles.button, { backgroundColor: fill, borderColor: secondary ? p.line : fill, opacity: enabled ? 1 : 0.6 }]}
    >
      <Text style={[styles.buttonText, { color: secondary ? p.ink : enabled ? theme.onAccent : p.mute }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  toastLayer: { height: 0, zIndex: 3, elevation: 3 },
  header: { paddingHorizontal: 16, paddingVertical: 10, gap: 2, borderBottomWidth: StyleSheet.hairlineWidth, zIndex: 2 },
  headerTop: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 },
  towards: { flex: 1 },
  sampleTag: {
    paddingHorizontal: 8, paddingVertical: 2, borderWidth: 1, borderRadius: 999, fontSize: 12, fontWeight: '700',
    overflow: 'hidden',
  },
  menuButton: { paddingHorizontal: 8 },
  menu: {
    position: 'absolute', top: 40, right: 12, borderWidth: 1, borderRadius: theme.radius, elevation: 4,
    shadowColor: '#000', shadowOpacity: 0.15, shadowRadius: 6, shadowOffset: { width: 0, height: 2 },
  },
  menuItem: { paddingHorizontal: 16, paddingVertical: 12 },
  next: { fontSize: 20, fontWeight: '700' },
  map: { flex: 3 },
  note: { paddingHorizontal: 16, paddingVertical: 6, fontSize: 13 },
  timelineWithMap: { flex: 2 },
  actions: { padding: 12, gap: 8, borderTopWidth: StyleSheet.hairlineWidth },
  hint: { textAlign: 'center', fontSize: 13 },
  button: { paddingVertical: 14, borderRadius: 10, borderWidth: 1, alignItems: 'center' },
  buttonText: { fontWeight: '700', fontSize: 16 },
});
