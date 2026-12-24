import {
  boardingStep, emptyCollection, startTrip, tripStep, type BoardingState,
  type ActiveTrip, type Collection, type Fix, type TripEffect, type TripEvent, type TripLeg, type TripMode, type TripStop,
} from '@transport/shared';
import { findingStop, resultHeadline,
  advanceLabel, boardHint, boardingGate, boardingLeg, currentKm, earnsNothing, followBearing, legBounds, noFixFallback,
  rideSummary, timelineStops, resultRows, resultTotalLabel, rideLabels, tripLinesGeoJSON, walkOver,
} from './rideView';

// Stops 1 km apart heading north from (1.30, 103.80).
const KM_LAT = 1 / 111.195;
const stop = (code: string, name: string, km: number): TripStop =>
  ({ code, name, lat: 1.3 + km * KM_LAT, lng: 103.8, km });
const leg = (mode: TripMode, service: string, names: string[], minutes = 10): TripLeg => {
  const stops = names.map((n, i) => stop(mode === 'bus' ? `0${i}00${i}` : '', n, i));
  return {
    mode, service, minutes, towards: names[names.length - 1], km: names.length - 1,
    line: stops.map((s) => [s.lat, s.lng]), stops,
  };
};
const bus = leg('bus', '155', ['A', 'B', 'C', 'D']);
const mrt = leg('mrt', 'EW', ['Paya Lebar', 'Eunos', 'Kembangan']);
const walk = leg('walk', '', ['Kembangan', 'Home'], 5);
const plan = (...legs: TripLeg[]) => ({ minutes: 30, walkMinutes: 5, changes: legs.length - 1, legs });

const T0 = 1_000_000;
const run = (t: ActiveTrip, ...events: TripEvent[]) =>
  events.reduce<ActiveTrip>((acc, e) => tripStep(acc, e).trip!, t);
const start = (c: Collection = emptyCollection(), ...legs: TripLeg[]) =>
  startTrip(plan(...(legs.length ? legs : [bus, mrt, walk])), 'Home', T0, c);

describe('rideSummary', () => {
  it('offers to board the waiting bus by its number', () => {
    const s = rideSummary(start(), emptyCollection(), false);
    expect(s.boardText).toBe("I've boarded bus 155");
    expect(s.boardEnabled).toBe(false);
    expect(s.nextLabel).toBe('Board at');
    expect(s.nextName).toBe('A');
  });

  it('enables boarding once the caller says it is ready', () => {
    expect(rideSummary(start(), emptyCollection(), true).boardEnabled).toBe(true);
  });

  it('offers to board the train on an MRT leg', () => {
    const s = rideSummary(start(emptyCollection(), mrt), emptyCollection(), false);
    expect(s.boardText).toBe("I've boarded the train");
    expect(s.underground).toBe(false);
  });

  it('has no board button while riding, and names the next stop', () => {
    const t = run(start(), { type: 'board', at: T0, evidence: 'moving' });
    const s = rideSummary(t, emptyCollection(), true);
    expect(s.boardText).toBeNull();
    expect(s.boardEnabled).toBe(false);
    expect(s.nextLabel).toBe('Next stop');
    expect(s.nextName).toBe('B');
  });

  it('counts awarded legs plus what the current leg has earned so far', () => {
    let t = run(start(), { type: 'board', at: T0, evidence: 'moving' });
    // Ride the bus to its end: 3 km × 5 + 3 new stops × 3 + first ride 30 = 54.
    t = run(t, { type: 'devAdvance' }, { type: 'devAdvance' }, { type: 'myStop', now: T0 + 60_000 });
    expect(t.legs[0].award?.points).toBe(54);
    // One station into the train: 1 km × 2 + 1 new station × 3 + first ride 30 + change 20 = 55.
    t = run(t, { type: 'board', at: T0 + 120_000, evidence: 'moving' }, { type: 'devAdvance' });
    const s = rideSummary(t, emptyCollection(), false);
    expect(s.pointsSoFar).toBe(54 + 55);
    expect(s.kmSoFar).toBe(4);
    expect(s.nextLabel).toBe('Next station');
    expect(s.nextName).toBe('Kembangan');
  });

  it('does not count again stops the collection already has', () => {
    const c: Collection = { ...emptyCollection(), seen: ['bus:01001'], rode: ['bus:155'] };
    const t = run(start(c), { type: 'board', at: T0, evidence: 'moving' }, { type: 'devAdvance' });
    // 1 km × 5, stop B already seen, already rode 155.
    expect(rideSummary(t, c, false).pointsSoFar).toBe(5);
  });

  it('shows no points when the trip earns none', () => {
    const t = run(start(), { type: 'board', at: T0, evidence: 'none' }, { type: 'devAdvance' });
    expect(rideSummary(t, emptyCollection(), false).pointsSoFar).toBe(0);
  });

  it('is underground while riding the train', () => {
    const t = run(start(emptyCollection(), mrt), { type: 'board', at: T0, evidence: 'underground' });
    expect(rideSummary(t, emptyCollection(), false).underground).toBe(true);
  });

  it('walks to the destination on the last leg', () => {
    const s = rideSummary(start(emptyCollection(), walk), emptyCollection(), false);
    expect(s).toMatchObject({ nextLabel: 'Walk to', nextName: 'Home', boardText: null, underground: false });
  });
});

describe('boardHint and advanceLabel', () => {
  it('uses the bus or train wording', () => {
    expect(boardHint(bus)).toBe('Activates once the bus starts moving');
    expect(boardHint(mrt)).toBe('Activates once the train starts moving');
    expect(advanceLabel(bus)).toBe("I'm at the next stop");
    expect(advanceLabel(mrt)).toBe("I'm at the next station");
  });
});

describe('timelineStops', () => {
  it('dims passed stops and tags new ones, counting a repeated stop once', () => {
    const loop: TripLeg = { ...bus, stops: [...bus.stops.slice(0, 3), { ...bus.stops[1], km: 3 }] };
    const c: Collection = { ...emptyCollection(), seen: ['bus:02002'] };
    const t = run(start(c, loop), { type: 'board', at: T0, evidence: 'moving' }, { type: 'devAdvance' });
    expect(timelineStops(t, c)).toEqual([
      { name: 'A', passed: true, current: false, isNew: false },
      { name: 'B', passed: false, current: true, isNew: true },
      { name: 'C', passed: false, current: false, isNew: false },
      { name: 'B', passed: false, current: false, isNew: false },
    ]);
  });

  it('tags nothing on a trip that earns no points', () => {
    const t = run(start(), { type: 'board', at: T0, evidence: 'none' });
    expect(timelineStops(t, emptyCollection()).some((s) => s.isNew)).toBe(false);
  });
});

describe('currentKm', () => {
  it('is at the boarding stop while waiting', () => {
    expect(currentKm(start(), T0 + 600_000)).toBe(0);
  });

  it('uses the furthest of the snapped km and the reached stop', () => {
    const t = run(start(), { type: 'board', at: T0, evidence: 'moving' }, { type: 'devAdvance' });
    expect(currentKm(t, T0)).toBe(1);
    expect(currentKm({ ...t, legs: [{ ...t.legs[0], km: 1.4 }, ...t.legs.slice(1)] }, T0)).toBe(1.4);
  });

  it('moves along a walk by time', () => {
    const t = start(emptyCollection(), walk);
    expect(currentKm(t, T0 + 150_000)).toBeCloseTo(0.5);
    expect(currentKm(t, T0 + 3_600_000)).toBe(1);
  });
});

describe('followBearing', () => {
  const fix = (speed: number | null, heading: number | null, accuracy = 10): Fix & { heading: number | null } =>
    ({ lat: 1.3, lng: 103.8, accuracy, speed, at: T0, heading });

  it('follows the GPS course when moving fast on a good fix', () => {
    expect(followBearing(bus, 0.5, fix(5, 90), T0)).toBe(90);
  });

  it('falls back to the line direction when slow, poor, stale or without a heading', () => {
    expect(followBearing(bus, 0.5, fix(2, 90), T0)).toBeCloseTo(0);
    expect(followBearing(bus, 0.5, fix(5, 90, 80), T0)).toBeCloseTo(0);
    expect(followBearing(bus, 0.5, fix(5, 90), T0 + 60_000)).toBeCloseTo(0);
    expect(followBearing(bus, 0.5, fix(5, -1), T0)).toBeCloseTo(0);
    expect(followBearing(bus, 0.5, null, T0)).toBeCloseTo(0);
  });
});

describe('map data', () => {
  it('draws every leg: bus in the accent, MRT in its line colour, walks dotted', () => {
    const lines = tripLinesGeoJSON(plan(bus, mrt, walk));
    expect(lines.features.map((f) => f.properties)).toEqual([
      { kind: 'bus', color: '#272831' },
      { kind: 'mrt', color: '#009645' },
      { kind: 'walk', color: '#6b6c72' },
    ]);
    expect(lines.features[0].geometry.coordinates[0]).toEqual([103.8, 1.3]);
  });

  it('bounds a leg as west, south, east, north', () => {
    const [w, s, e, n] = legBounds(bus);
    expect([w, s, e]).toEqual([103.8, 1.3, 103.8]);
    expect(n).toBeCloseTo(1.3 + 3 * KM_LAT);
  });
});

describe('noFixFallback', () => {
  it('waits 60 s from the leg becoming current when no fix has arrived', () => {
    expect(noFixFallback(null, T0, T0 + 59_000)).toBe(false);
    expect(noFixFallback(null, T0, T0 + 60_000)).toBe(true);
  });

  it('counts from the last fix when there was one', () => {
    expect(noFixFallback(T0 + 30_000, T0, T0 + 60_000)).toBe(false);
    expect(noFixFallback(T0 + 30_000, T0, T0 + 90_000)).toBe(true);
  });

  it('counts from the leg when the last fix came before it', () => {
    expect(noFixFallback(T0 - 120_000, T0, T0 + 59_000)).toBe(false);
  });
});

describe('boardingGate', () => {
  const base = { location: 'granted' as const, waiting: true, lastFixAt: T0, since: T0 - 120_000, now: T0 + 60_000 };

  it('keeps underground evidence when fixes stop for 60 s, with the fallback off', () => {
    const g = boardingGate({ ...base, evidence: { kind: 'underground', at: T0 } });
    expect(g).toEqual({ noFixes: false, ready: true, evidence: 'underground', at: T0 });
  });

  it('keeps moving evidence however late the tap', () => {
    const g = boardingGate({ ...base, evidence: { kind: 'moving', at: T0 - 30_000 }, now: T0 + 600_000 });
    expect(g).toEqual({ noFixes: false, ready: true, evidence: 'moving', at: T0 - 30_000 });
  });

  it('falls back to boarding without evidence after 60 s of no fixes and no evidence', () => {
    expect(boardingGate({ ...base, now: T0 + 59_000 })).toMatchObject({ noFixes: false, ready: false });
    expect(boardingGate(base)).toEqual({ noFixes: true, ready: true, evidence: 'none', at: null });
  });

  it('waits again after the app returns to the foreground (since is reset then)', () => {
    expect(boardingGate({ ...base, lastFixAt: null, since: T0 + 59_000 })).toMatchObject({ noFixes: false, ready: false });
  });

  it('boards without evidence when location is not granted, and waits while it is unknown', () => {
    expect(boardingGate({ ...base, location: 'denied', now: T0 })).toEqual(
      { noFixes: false, ready: true, evidence: 'none', at: null });
    expect(boardingGate({ ...base, location: 'imprecise', now: T0 }).ready).toBe(true);
    expect(boardingGate({ ...base, location: 'unknown', now: T0 }).ready).toBe(false);
  });

  it('waits while the location card is still asking', () => {
    expect(boardingGate({ ...base, location: 'ask', now: T0 }).ready).toBe(false);
  });

  it('boards without evidence after 30 s of fast movement the gate could not prove', () => {
    expect(boardingGate({ ...base, now: T0, movingUnproven: true }))
      .toEqual({ noFixes: false, ready: true, evidence: 'none', at: null });
    expect(boardingGate({ ...base, now: T0, movingUnproven: true, evidence: { kind: 'moving', at: T0 } }).evidence)
      .toBe('moving');
  });

  it('never falls back once the leg is boarded', () => {
    expect(boardingGate({ ...base, waiting: false }).noFixes).toBe(false);
  });
});

describe('the boarding gate across a walk', () => {
  const station = mrt.stops[0];
  const fixAt = (at: number, p = station): Fix => ({ lat: p.lat, lng: p.lng, accuracy: 10, speed: 0, at });
  const walkIn: TripLeg = { ...leg('walk', '', ['Home', 'Paya Lebar'], 5) };
  const onWalk = () => startTrip(plan(walkIn, mrt), 'Kembangan', T0, emptyCollection());

  it('watches the vehicle leg after the current walk, and the current waiting leg', () => {
    expect(boardingLeg(onWalk())).toBe(1);
    expect(boardingLeg(start())).toBe(0);
    expect(boardingLeg(run(start(), { type: 'board', at: T0, evidence: 'moving' }))).toBeNull();
    expect(boardingLeg(start(emptyCollection(), bus, walk))).toBe(0);
  });

  it('walk to the MRT, a good fix at the station, then 60 s without fixes: boards underground, not without evidence', () => {
    let t = onWalk();
    const target = boardingLeg(t)!;
    let s: BoardingState = boardingStep({}, t.plan.legs[target], fixAt(T0 + 60_000), T0 + 60_000);
    for (let now = T0 + 61_000; now <= T0 + 120_000; now += 1000) s = boardingStep(s, t.plan.legs[target], null, now);
    expect(s.evidence).toEqual({ kind: 'underground', at: T0 + 60_000 });

    // The walk is still current: the gate's evidence ends it.
    expect(walkOver(t, target, s.evidence)).toBe(true);
    t = run(t, { type: 'endWalk', now: T0 + 120_000 });
    expect(t.leg).toBe(target);
    expect(boardingLeg(t)).toBe(target);
    expect(walkOver(t, target, s.evidence)).toBe(false);
    const gate = boardingGate({
      location: 'granted', waiting: true, evidence: s.evidence, lastFixAt: T0 + 60_000, since: T0 + 120_000,
      now: T0 + 180_000,
    });
    expect(gate).toEqual({ noFixes: false, ready: true, evidence: 'underground', at: T0 + 60_000 });
  });

  it('does not end the walk without evidence', () => {
    expect(walkOver(onWalk(), 1, undefined)).toBe(false);
  });
});

describe('earnsNothing', () => {
  it('follows the trip once it earns no points, whatever location now says', () => {
    const t = run(start(), { type: 'board', at: T0, evidence: 'none' });
    expect(earnsNothing(t, 'granted')).toBe(true);
    expect(earnsNothing(start(), 'granted')).toBe(false);
  });
  it('warns while location is off, unasked or imprecise', () => {
    for (const state of ['ask', 'denied', 'imprecise'] as const) expect(earnsNothing(start(), state)).toBe(true);
    expect(earnsNothing(start(), 'unknown')).toBe(false);
  });
});

describe('resultRows', () => {
  // Every effect of a trip, leg by leg.
  const effectsOf = (t: ActiveTrip, ...events: TripEvent[]) => {
    const effects: TripEffect[] = [];
    let trip: ActiveTrip | null = t;
    for (const e of events) {
      const step: ReturnType<typeof tripStep> = tripStep(trip!, e);
      trip = step.trip;
      effects.push(...step.effects);
    }
    return effects;
  };
  const rideBus: TripEvent[] = [
    { type: 'board', at: T0, evidence: 'moving' }, { type: 'devAdvance' }, { type: 'devAdvance' },
    { type: 'myStop', now: T0 + 60_000 },
  ];
  const rideTrain: TripEvent[] = [
    { type: 'board', at: T0 + 120_000, evidence: 'moving' }, { type: 'devAdvance' },
    { type: 'myStop', now: T0 + 180_000 },
  ];

  it('breaks a finished trip into the rows of the scoring table', () => {
    const effects = effectsOf(start(emptyCollection(), bus, mrt), ...rideBus, ...rideTrain);
    expect(resultRows(effects)).toEqual([
      { label: '3.0 km by bus', points: 15 },
      { label: '2.0 km by MRT', points: 4 },
      { label: '5 new stops and stations', points: 15 },
      { label: 'First ride on 155 and EW', points: 60 },
      { label: '1 smooth change', points: 20 },
      { label: 'Finished the whole trip', points: 50 },
    ]);
    const close = effects.find((e) => e.type === 'close')!;
    expect(resultRows(effects).reduce((sum, r) => sum + r.points, 0)).toBe(close.entry.points);
  });

  it('omits rows worth nothing, and the finish bonus when ended early', () => {
    const c: Collection = { ...emptyCollection(), seen: ['bus:01001'], rode: ['bus:155'] };
    const effects = effectsOf(start(c, bus, mrt),
      { type: 'board', at: T0, evidence: 'moving' }, { type: 'devAdvance' }, { type: 'endHere', now: T0 + 60_000 });
    expect(resultRows(effects)).toEqual([{ label: '1.0 km by bus', points: 5 }]);
  });

  it('says one new stop or station in the singular', () => {
    const c: Collection = { ...emptyCollection(), seen: ['bus:02002', 'bus:03003'] };
    const effects = effectsOf(start(c, bus), ...rideBus);
    expect(resultRows(effects)).toContainEqual({ label: '1 new stop or station', points: 3 });
  });

  it('counts several changes together', () => {
    const second = leg('bus', '7', ['D', 'E']);
    const third = leg('bus', '10', ['E', 'F']);
    const ride = (at: number): TripEvent[] => [{ type: 'board', at, evidence: 'moving' }, { type: 'myStop', now: at + 600_000 }];
    const rows = resultRows(effectsOf(start(emptyCollection(), bus, second, third),
      ...ride(T0), ...ride(T0 + 700_000), ...ride(T0 + 1_400_000)));
    expect(rows).toContainEqual({ label: '2 smooth changes', points: 40 });
    expect(rows).toContainEqual({ label: 'First ride on 155, 7 and 10', points: 90 });
  });

  it('says only that location was off on a trip that earned no points', () => {
    const effects = effectsOf(start(emptyCollection(), bus),
      { type: 'board', at: T0, evidence: 'none' }, { type: 'myStop', now: T0 + 600_000 });
    expect(resultRows(effects)).toEqual([{ label: 'No points: location was off', points: 0 }]);
  });

  it('keeps what was awarded before location went off', () => {
    const effects = effectsOf(start(emptyCollection(), bus, mrt), ...rideBus,
      { type: 'board', at: T0 + 120_000, evidence: 'none' }, { type: 'myStop', now: T0 + 900_000 });
    expect(resultRows(effects)).toEqual([
      { label: '3.0 km by bus', points: 15 },
      { label: '3 new stops and stations', points: 9 },
      { label: 'First ride on 155', points: 30 },
      { label: 'No points: location was off', points: 0 },
    ]);
  });

  it('ends a sample trip with what it would have earned, and says none of it was saved', () => {
    const effects = effectsOf(start(emptyCollection(), bus, mrt), ...rideBus, ...rideTrain);
    const rows = resultRows(effects, true);
    expect(rows.slice(0, -1)).toEqual(resultRows(effects));
    expect(rows[rows.length - 1]).toEqual({ label: 'Sample trip: no points saved', points: 0 });
  });
});

describe('resultTotalLabel', () => {
  it('says what a sample trip would have earned', () => {
    expect(resultTotalLabel(120, true)).toBe('Would have earned 120 points');
  });

  it('states the points of a real trip', () => {
    expect(resultTotalLabel(120, false)).toBe('120 points');
  });
});

describe('rideLabels', () => {
  it('turns ride keys into service numbers and line codes', () => {
    expect(rideLabels(['bus:155', 'mrt:EW'])).toEqual(['155', 'EW']);
  });
});

describe('a ride with no destination', () => {
  const entry = { at: 1, to: 'Bugis Stn', legs: ['bus:154'], km: 3, points: 50, finished: false, noPoints: false };
  it('is named by its bus and where it ended', () => {
    expect(resultHeadline({ ...entry, ride: true })).toBe('You rode bus 154 to Bugis Stn');
    expect(resultHeadline(entry)).toBe('You ended the trip early');
    expect(resultHeadline({ ...entry, finished: true })).toBe('You made it to Bugis Stn');
  });
  it('waits for the first fix after the app is opened, but not for long', () => {
    expect(findingStop(true, null, 0, 5000)).toBe(true);
    expect(findingStop(true, 4000, 0, 5000)).toBe(false);
    expect(findingStop(true, null, 0, 10_000)).toBe(false);
    expect(findingStop(false, null, 0, 5000)).toBe(false);
  });
});
