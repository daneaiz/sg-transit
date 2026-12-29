import {
  boardingStep, emptyCollection, startTrip, tripStep, type BoardingState,
  type ActiveTrip, type Collection, type Fix, type TripEffect, type TripEvent, type TripLeg, type TripMode, type TripStop,
} from '@transport/shared';
import { atStop, atWalkStart, findingStop, resultHeadline, resultSound, stopIsNext,
  advanceLabel, arrivedLabel, boardHint, boardingGate, boardingLeg, changingTrains, currentKm, endTripBody, farNotice, fitCamera, followBearing, tripBounds, tripEnds, noFixFallback,
  noXpNote, passedLines, placeOnFoot, resultFacts, riddenParts, rideSummary, guessing, guessKm, guessNote, kmRidden, mapLabels, timelineStops, rideLabels, tripLinesGeoJSON, tripStations, tripLit, walkOver, wayNotice,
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

test('ending early says what is kept', () => {
  expect(endTripBody(75, 'Bugis')).toBe('You keep the 75 XP you’ve earned. Bugis can wait.');
  expect(endTripBody(0, 'Home')).toBe('No XP earned yet. Home can wait.');
});

it('says how far away the trip is, in round numbers', () => {
  expect(farNotice(1.62).message).toContain('1.6 km away');
  expect(farNotice(0.63).message).toContain('600 m away');
});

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
    // To where the train is now, past the station: 3 km by bus, 1.4 by train.
    expect(kmRidden(t, 1.4)).toBeCloseTo(4.4);
    expect(s.nextLabel).toBe('Next station');
    expect(s.nextName).toBe('Kembangan');
  });

  it('has ridden nothing while walking or waiting', () => {
    expect(kmRidden(start(), 0)).toBe(0);
    expect(kmRidden(start(emptyCollection(), walk, bus), 0.5)).toBe(0);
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

  it('walks to the destination on the last leg', () => {
    const s = rideSummary(start(emptyCollection(), walk), emptyCollection(), false);
    expect(s).toMatchObject({ nextLabel: 'Walk to', nextName: 'Home', boardText: null });
  });
});

describe('boardHint and advanceLabel', () => {
  it('uses the bus or train wording', () => {
    expect(boardHint(bus)).toBe('You can tap this once the bus starts moving.');
    expect(boardHint(mrt)).toBe("You can tap this once you're at the station. If your phone can't tell, give it a minute.");
    expect(advanceLabel(bus)).toBe("I'm at the next stop");
    expect(advanceLabel(mrt)).toBe("I'm at the next station");
  });
});

describe('arrivedLabel', () => {
  it('ends a walk at the next stop or station, or the trip, and shows on walks only', () => {
    const on = (...legs: TripLeg[]) => startTrip(plan(...legs), 'X', T0, emptyCollection());
    expect(arrivedLabel(on(walk, bus))).toBe("I'm at the bus stop");
    expect(arrivedLabel(on(walk, mrt))).toBe("I'm at the station");
    expect(arrivedLabel(on(walk))).toBe("I'm here, finish trip");
    expect(arrivedLabel(on(bus, walk))).toBeNull();
  });
});

describe('mapLabels', () => {
  const names = (t: ActiveTrip) => mapLabels(t).map((l) => (l.inOverview ? `(${l.name})` : l.name));
  /** A walk of so many km on from the end of a leg. */
  const walkOn = (from: TripLeg, km: number): TripLeg => {
    const at = from.stops.at(-1)!;
    const stops = [{ ...at, km: 0 }, { ...at, code: '', name: 'Destination', lat: at.lat + km * KM_LAT, km }];
    return { mode: 'walk', service: '', towards: 'Destination', minutes: 5, km, line: stops.map((s) => [s.lat, s.lng]), stops };
  };
  const trip = (...legs: TripLeg[]) => startTrip(plan(...legs), 'Home', T0, emptyCollection());

  it('names one of the last station and the end of the trip when they are close, and the end in the overview', () => {
    // Not known as stations, so without a sign of their own.
    const ride = leg('mrt', 'EW', ['X', 'Y', 'Z']);
    expect(names(trip(ride, walkOn(ride, 0.3)))).toEqual(['X', 'Z', '(Home)']);
    expect(names(trip(ride, walkOn(ride, 0.8)))).toEqual(['X', 'Z', 'Home']);
    // A bus is followed from closer by, so the same names stand apart.
    expect(names(trip(bus, walkOn(bus, 0.3)))).toEqual([bus.stops[0].name, bus.stops.at(-1)!.name, 'Home']);
  });

  it('names the end of the trip on the walk to it', () => {
    expect(names(trip(walkOn(mrt, 0.3)))).toEqual(['Home']);
  });

  it('leaves out what lies at a station with a sign of its own, which says the same', () => {
    // Trains are followed from further out, so the end of the trip is close by too.
    expect(names(trip(mrt, walkOn(mrt, 0.3)))).toEqual(['(Home)']);
    expect(names(trip(mrt, walkOn(mrt, 0.8)))).toEqual(['Home']);
    // Ends at the station.
    expect(names(trip(mrt))).toEqual(['(Home)']);
    // The bus stops next to it.
    const { lat, lng } = mrt.stops[0];
    const at = (code: string, name: string, north: number, km: number): TripStop => ({ code, name, lat: lat + north * KM_LAT, lng, km });
    const feeder: TripLeg = { ...bus, stops: [at('1', 'Far', -1, 0), at('2', 'Paya Lebar Stn', -0.05, 0.95)], line: [] };
    expect(names(trip(feeder, mrt))).toEqual(['Far', '(Home)']);
  });

  it('names the stations passed on the way', () => {
    const t = run(trip(mrt), { type: 'board', at: T0, evidence: 'moving' });
    expect(names(t)).toEqual(['Eunos', '(Home)']);
  });
});

describe('tripStations', () => {
  it('has those to board, change or get off at, once each, where the trip puts them', () => {
    const on = leg('mrt', 'CC', ['Kembangan', 'Nowhere', 'Bishan']);
    const found = tripStations(plan(bus, mrt, on, walk));
    expect(found.map((s) => s.name)).toEqual(['Paya Lebar', 'Kembangan', 'Bishan']);
    expect(found[0]).toMatchObject({ lat: mrt.stops[0].lat, lng: mrt.stops[0].lng, codes: ['CC9', 'EW8'] });
    expect(tripStations(plan(bus, walk))).toEqual([]);
  });
});

describe('timelineStops', () => {
  it('dims passed stops and tags new ones, counting a repeated stop once', () => {
    const codeOf = (name: string) => bus.stops.find((s) => s.name === name)!.code;
    const loop: TripLeg = { ...bus, stops: [...bus.stops.slice(0, 3), { ...bus.stops[1], km: 3 }] };
    const c: Collection = { ...emptyCollection(), seen: ['bus:02002'] };
    const t = run(start(c, loop), { type: 'board', at: T0, evidence: 'moving' }, { type: 'devAdvance' });
    expect(timelineStops(t, c)).toEqual([
      { code: codeOf('A'), name: 'A', passed: true, current: false, isNew: false },
      { code: codeOf('B'), name: 'B', passed: false, current: true, isNew: true },
      { code: codeOf('C'), name: 'C', passed: false, current: false, isNew: false },
      { code: codeOf('B'), name: 'B', passed: false, current: false, isNew: false },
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
      { kind: 'bus', color: '#152238' },
      { kind: 'mrt', color: '#009645' },
      { kind: 'walk', color: '#566575' },
    ]);
    expect(lines.features[0].geometry.coordinates[0]).toEqual([103.8, 1.3]);
  });

  it('bounds every leg of a trip as west, south, east, north', () => {
    const east: TripLeg = { ...walk, line: [[1.3, 103.8], [1.3, 103.9]] };
    const [w, s, e, n] = tripBounds(plan(east, bus));
    expect([w, s, e]).toEqual([103.8, 1.3, 103.9]);
    expect(n).toBeCloseTo(1.3 + 3 * KM_LAT);
  });
});

describe('fitCamera', () => {
  it('fits the wider way and looks at the middle', () => {
    // 0.1 degrees is 0.1422 points at zoom 0, so 291 at zoom 11.
    const { center, zoom } = fitCamera([103.8, 1.3, 103.9, 1.31], 291.27, 291.27);
    expect(zoom).toBeCloseTo(11, 2);
    expect(center[0]).toBeCloseTo(103.85);
    expect(center[1]).toBeCloseTo(1.305);
    expect(fitCamera([103.8, 1.3, 103.81, 1.4], 291.27, 291.27).zoom).toBeCloseTo(11, 2);
  });
  it('does not go closer than the streets, even for a single point', () =>
    expect(fitCamera([103.8, 1.3, 103.8, 1.3], 300, 300).zoom).toBe(16));
});

describe('tripEnds', () => {
  it('goes from the start of the first leg to the end of the last', () => {
    expect(tripEnds(plan(walk, bus))).toEqual([{ lat: walk.line[0][0], lng: 103.8 }, { lat: bus.line[3][0], lng: 103.8 }]);
  });
  it('goes by the stops of a leg without a line', () => {
    const [from, to] = tripEnds(plan({ ...bus, line: [] }));
    expect([from, to]).toEqual([bus.stops[0], bus.stops[3]]);
  });
  it('has none for a trip without legs', () => expect(tripEnds(plan())).toEqual([undefined, undefined]));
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

  // Fixes keep coming, but none that show a train moving.
  const below = { ...base, train: true, lastFixAt: T0 + 60_000, since: T0 };

  it('boards a train with XP, at the tap, as soon as the rider has been at the station', () => {
    expect(boardingGate({ ...below, now: T0, inStation: true })).toEqual({ noFixes: false, ready: true, evidence: 'underground', at: null });
    expect(boardingGate({ ...below, now: T0, inStation: true, waiting: false }).ready).toBe(false);
    expect(boardingGate({ ...below, now: T0, inStation: true, train: false }).ready).toBe(false);
  });

  it('boards a train with XP at once when changing from another', () => {
    expect(boardingGate({ ...below, now: T0, changing: true })).toMatchObject({ ready: true, evidence: 'underground' });
  });

  it('never leaves a train rider stuck, whatever fixes come: boards without evidence after 60 s', () => {
    expect(boardingGate({ ...below, now: T0 + 59_000 }).ready).toBe(false);
    expect(boardingGate(below)).toEqual({ noFixes: false, ready: true, evidence: 'none', at: null });
    expect(boardingGate({ ...below, train: false }).ready).toBe(false);
  });

  it('is ready for a rider standing at a train station with a good fix every few seconds', () => {
    let s: BoardingState = {};
    const { lat, lng } = mrt.stops[0];
    for (let at = T0; at <= T0 + 4_000; at += 2_000) s = boardingStep(s, mrt, { lat, lng, accuracy: 35, speed: 0, at }, at);
    expect(boardingGate({ ...below, now: T0 + 4_000, evidence: s.evidence, inStation: s.inStation })).toMatchObject({ ready: true, evidence: 'underground' });
  });

  it('knows a change of trains, across a walk too, but not one from a bus or without location', () => {
    const change = (first: TripLeg, evidence: 'moving' | 'none') => run(startTrip(plan(first, walk, mrt), 'X', T0, emptyCollection()),
      { type: 'board', at: T0, evidence }, { type: 'myStop', now: T0 + 3600_000 }, { type: 'endWalk', now: T0 + 3600_000 });
    expect(changingTrains(change(mrt, 'moving'))).toBe(true);
    expect(changingTrains(change(mrt, 'none'))).toBe(false);
    expect(changingTrains(change(bus, 'moving'))).toBe(false);
    expect(changingTrains(start(emptyCollection(), mrt))).toBe(false);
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

describe('the result of a trip', () => {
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

  it('adds up a finished trip', () => {
    const effects = effectsOf(start(emptyCollection(), bus, mrt), ...rideBus, ...rideTrain);
    expect(resultFacts(effects)).toEqual({ km: 5, newStops: 5, firstRides: ['bus:155', 'mrt:EW'] });
  });

  it('leaves out what was already collected, and the part not ridden', () => {
    const c: Collection = { ...emptyCollection(), seen: ['bus:01001'], rode: ['bus:155'] };
    const effects = effectsOf(start(c, bus, mrt),
      { type: 'board', at: T0, evidence: 'moving' }, { type: 'devAdvance' }, { type: 'endHere', now: T0 + 60_000 });
    expect(resultFacts(effects)).toEqual({ km: 1, newStops: 0, firstRides: [] });
    const [part, ...others] = riddenParts(plan(bus, mrt), effects);
    expect(others).toEqual([]);
    expect(part.stops.map((s) => (s as TripStop).name)).toEqual(['A', 'B']);
    expect(part.line[part.line.length - 1].lat).toBeCloseTo(1.3 + KM_LAT);
  });
});

describe('noXpNote', () => {
  const entry = { at: 1, to: 'Home', legs: ['bus:154'], km: 3, points: 50, finished: true, noPoints: false };
  it('says why XP was not saved', () => {
    expect(noXpNote(entry)).toBeNull();
    expect(noXpNote(entry, true)).toContain('pretend ride');
    expect(noXpNote({ ...entry, noPoints: true, points: 0 })).toBe('Location was off, so this trip earned no XP.');
    expect(noXpNote({ ...entry, noPoints: true })).toContain('part of the trip');
  });
  it('reassures a rider who ended early', () =>
    expect(noXpNote({ ...entry, finished: false })).toBe('Changed your mind? It happens. You keep the XP for the part you rode.'));
});

describe('passedLines', () => {
  it('has nothing before boarding, then the line so far', () => {
    expect(passedLines(start(emptyCollection(), bus), 0)).toEqual([]);
    const t = run(start(emptyCollection(), bus), { type: 'board', at: T0, evidence: 'moving' });
    const [line] = passedLines(t, 1.5);
    expect(line).toHaveLength(3);
    expect(line[2].lat).toBeCloseTo(1.3 + 1.5 * KM_LAT);
  });
});

describe('tripLit', () => {
  const names = (t: ActiveTrip) => tripLit(t).map((s) => (s as TripStop).name);
  it('has nothing before boarding, then each stop reached', () => {
    const t = start(emptyCollection(), bus);
    expect(names(t)).toEqual([]);
    const on = run(t, { type: 'board', at: T0, evidence: 'moving' });
    expect(names(on)).toEqual(['A']);
    expect(names(run(on, { type: 'devAdvance' }))).toEqual(['A', 'B']);
  });
  it('lights nothing when location was off', () => {
    expect(names(run(start(emptyCollection(), bus), { type: 'board', at: T0, evidence: 'none' }))).toEqual([]);
  });
});

describe('guessing where a train is', () => {
  const MIN = 60_000;
  const long = leg('mrt', 'EW', ['A', 'B', 'C', 'D', 'E'], 8); // 1 km every 2 minutes
  const board = (evidence: 'moving' | 'underground', l = long) => run(start(emptyCollection(), l), { type: 'board', at: T0, evidence });
  const fixAt = (km: number, at: number): TripEvent =>
    ({ type: 'fix', fix: { lat: 1.3 + km * KM_LAT, lng: 103.8, accuracy: 10, speed: 15, at }, now: at });

  it('guesses at once when boarded underground, and only on a train', () => {
    expect(guessing(start(emptyCollection(), long), T0)).toBe(false);
    expect(guessing(board('underground'), T0)).toBe(true);
    expect(guessing(board('moving', bus), T0 + 5 * MIN)).toBe(false);
  });
  it('waits half a minute without location before guessing', () => {
    expect(guessing(board('moving'), T0 + 29_000)).toBe(false);
    expect(guessing(board('moving'), T0 + 30_000)).toBe(true);
    const seen = run(board('underground'), fixAt(1.5, T0 + 5 * MIN));
    expect(guessing(seen, T0 + 5 * MIN + 29_000)).toBe(false);
    expect(guessing(seen, T0 + 5 * MIN + 30_000)).toBe(true);
  });
  it('moves on by the time since boarding, not past the next station', () => {
    expect(guessKm(board('underground'), T0 + MIN)).toBeCloseTo(0.5);
    expect(guessKm(board('underground'), T0 + 7 * MIN)).toBe(1);
  });
  it('goes on from the last place seen', () => {
    // Five minutes in the timetable says 2.5 km, but the train was seen at 1.2.
    const seen = run(board('underground'), fixAt(1.2, T0 + 5 * MIN));
    expect(guessKm(seen, T0 + 6 * MIN)).toBeCloseTo(1.7);
  });
  it('says why', () => {
    expect(guessNote('granted')).toContain('No GPS down here');
    expect(guessNote('denied')).toContain('Location is off');
  });
});

describe('a walk on the map', () => {
  const t = start(emptyCollection(), walk, bus); // 5 minutes for 1 km
  const MIN = 60_000;
  const fix = (km: number, at: number, accuracy = 10) => ({ lat: 1.3 + km * KM_LAT, lng: 103.8005, accuracy, speed: 0, at });
  it('puts the rider where the phone is, on foot and waiting but not on board', () => {
    expect(placeOnFoot(t, fix(0.3, T0), T0)).toEqual({ lat: 1.3 + 0.3 * KM_LAT, lng: 103.8005 });
    expect(placeOnFoot(t, fix(0.3, T0, 80), T0)).toBeNull();
    expect(placeOnFoot(t, fix(0.3, T0), T0 + MIN)).toBeNull();
    expect(placeOnFoot(t, null, T0)).toBeNull();
    const waiting = run(t, { type: 'arrived', now: T0 });
    expect(placeOnFoot(waiting, fix(0.95, T0), T0)).not.toBeNull();
    expect(placeOnFoot(run(waiting, { type: 'board', at: T0, evidence: 'moving' }), fix(0.95, T0), T0)).toBeNull();
  });
  it('goes on from the last place seen, as a guess after half a minute', () => {
    const seen = run(t, { type: 'fix', fix: fix(0.2, T0 + 3 * MIN), now: T0 + 3 * MIN });
    expect(guessing(seen, T0 + 3 * MIN + 29_000)).toBe(false);
    expect(guessing(seen, T0 + 4 * MIN)).toBe(true);
    expect(currentKm(seen, T0 + 4 * MIN)).toBeCloseTo(0.4);
    expect(guessKm(seen, T0 + 4 * MIN)).toBeCloseTo(0.4);
  });
  it('waits half a minute for the first location', () => {
    expect(guessing(t, T0 + 29_000)).toBe(false);
    expect(guessing(t, T0 + 30_000)).toBe(true);
    expect(guessNote('granted', true)).toBe("No GPS right now, so we're guessing where you are from a normal walking pace.");
  });
});

describe('atWalkStart', () => {
  const t = start(emptyCollection(), walk); // 5 minutes for 1 km
  const fix = (km: number, accuracy = 10) => ({ lat: 1.3 + km * KM_LAT, lng: 103.8, accuracy, speed: 0, at: T0 + 60_000 });
  it('is until the rider has walked off', () => {
    expect(atWalkStart(t, fix(0.03), T0 + 60_000)).toBe(true);
    expect(atWalkStart(t, fix(0.08), T0 + 60_000)).toBe(false);
  });
  it('goes by the pace without a good location', () => {
    expect(atWalkStart(t, null, T0 + 5_000)).toBe(true);
    expect(atWalkStart(t, null, T0 + 60_000)).toBe(false);
    expect(atWalkStart(t, fix(0.03, 5000), T0 + 60_000)).toBe(false);
  });
  it('is not on a ride', () => expect(atWalkStart(start(), fix(0), T0)).toBe(false));
});

describe('atStop', () => {
  const MIN = 60_000;
  const fixAt = (km: number, at: number): TripEvent =>
    ({ type: 'fix', fix: { lat: 1.3 + km * KM_LAT, lng: 103.8, accuracy: 10, speed: 0, at }, now: at });
  const on = (l: TripLeg, ...events: TripEvent[]) =>
    run(start(emptyCollection(), l), { type: 'board', at: T0, evidence: 'moving' }, ...events);
  const at = (l: TripLeg, km: number) => atStop(on(l, fixAt(km, T0 + MIN)), T0 + MIN);

  it('is not before boarding, nor on a walk', () => {
    expect(atStop(start(), T0)).toBe(false);
    expect(atStop(start(emptyCollection(), walk), T0)).toBe(false);
  });
  it('is from reaching a stop until the bus has left it', () => {
    expect(at(bus, 0.9)).toBe(false);
    expect(at(bus, 0.98)).toBe(true);
    expect(at(bus, 1.04)).toBe(true);
    expect(at(bus, 1.07)).toBe(false);
  });
  it('gives a train more room', () => {
    expect(at(mrt, 1.08)).toBe(true);
    expect(at(mrt, 1.12)).toBe(false);
  });
  it('stays while the bus waits there', () => {
    const t = on(bus, ...[1, 2, 3, 4].map((n) => fixAt(1.01, T0 + n * MIN)));
    expect(atStop(t, T0 + 4 * MIN)).toBe(true);
  });
  it('is when the rider says so, ahead of the location', () => {
    expect(atStop(on(bus, fixAt(0.8, T0 + MIN), { type: 'nextStop', now: T0 + MIN }), T0 + MIN)).toBe(true);
  });
  it('goes by the place when the km of a stop is a little out', () => {
    const out = { ...bus, stops: bus.stops.map((s, i) => (i === 1 ? { ...s, km: 0.92 } : s)) };
    expect(at(out, 1)).toBe(true);
  });
  it('moves on by the time once location is lost, on a bus too', () => {
    // 1 km every 200 seconds.
    const t = on(bus, fixAt(1, T0 + 4 * MIN));
    expect(atStop(t, T0 + 4 * MIN + 29_000)).toBe(true);
    expect(atStop(t, T0 + 5 * MIN)).toBe(false);
  });
});

describe('rideLabels', () => {
  it('turns ride keys into service numbers and line codes', () => {
    expect(rideLabels(['bus:155', 'mrt:EW'])).toEqual(['155', 'EW']);
  });
});

describe('a ride with no destination', () => {
  const entry = { at: 1, to: 'Bugis Stn', legs: ['bus:154'], km: 3, points: 50, finished: false, noPoints: false };
  it('is named by where it ended', () => {
    expect(resultHeadline({ ...entry, ride: true })).toBe('You rode to Bugis Stn');
    expect(resultHeadline(entry)).toBe('You ended the trip early');
    expect(resultHeadline({ ...entry, finished: true })).toBe('Bugis Stn reached');
  });
  it('waits for the first fix after the app is opened, but not for long', () => {
    expect(findingStop(true, null, 0, 5000)).toBe(true);
    expect(findingStop(true, 4000, 0, 5000)).toBe(false);
    expect(findingStop(true, null, 0, 10_000)).toBe(false);
    expect(findingStop(false, null, 0, 5000)).toBe(false);
  });
});

describe('what the ride sounds like', () => {
  it('chimes once, as the last stop becomes the next one', () => {
    const waiting = start();
    const on = run(waiting, { type: 'board', at: T0, evidence: 'moving' });
    const at = (reached: number): ActiveTrip => ({ ...on, legs: on.legs.map((l, i) => (i === 0 ? { ...l, reached } : l)) });
    expect(stopIsNext(null, at(2))).toBe(false);
    expect(stopIsNext(waiting, on)).toBe(false);
    expect(stopIsNext(at(0), at(1))).toBe(false);
    expect(stopIsNext(at(1), at(2))).toBe(true);
    expect(stopIsNext(at(2), at(2))).toBe(false);
  });
  it('ends on a side quest done, a trip done, or nothing for one cut short', () => {
    const entry = { at: 1, to: 'Bugis Stn', legs: ['bus:154'], km: 3, points: 50, finished: false, noPoints: false };
    const facts = { km: 3, newStops: 0, firstRides: ['bus:154'] };
    expect(resultSound({ ...entry, ride: true }, facts)).toBe('quest');
    expect(resultSound({ ...entry, ride: true }, { ...facts, firstRides: [] })).toBe('done');
    expect(resultSound({ ...entry, finished: true }, facts)).toBe('done');
    expect(resultSound(entry, facts)).toBeNull();
  });
});

describe('wayNotice', () => {
  const back = leg('bus', '155', ['Opp A', 'Z']);
  it('says nothing while all is well', () => expect(wayNotice(bus, back, { near: true })).toBeNull());
  it('names both stops when the rider is across the road', () => {
    const n = wayNotice(bus, back, { wrongSide: true })!;
    expect(n.message).toBe('You seem to be at Opp A. Bus 155 from there goes to Z. The bus for D stops across the road, at A.');
    expect(n.action).toBeUndefined();
  });
  it('tells a planned trip to turn back, and lets a ride follow the bus', () => {
    expect(wayNotice(bus, back, { wrongWay: true })).toMatchObject({ message: expect.stringContaining('take bus 155 back') });
    expect(wayNotice({ ...bus, ride: true }, back, { wrongWay: true })!.action).toBe('Follow this bus');
  });
  it('does not name the end of a loop, the same both ways', () =>
    expect(wayNotice(bus, { ...back, towards: 'D' }, { wrongSide: true })!.message).toContain('goes the other way. Your bus stops'));
});
