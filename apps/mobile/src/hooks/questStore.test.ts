import { emptyCollection, startTrip, type TripLeg, type TripPlan } from '@transport/shared';
import type { KeyValueStorage } from './favouritesStore';
import { createQuestStore } from './questStore';

const COLLECTION = 'quest.collection.v1';
const TRIP = 'quest.activeTrip.v1';

const stop = (code: string, km: number) => ({ code, name: `Stop ${code}`, lat: 1.3 + km / 111, lng: 103.8, km });
const busLeg = (service: string): TripLeg => {
  const stops = [stop('01012', 0), stop('01013', 1), stop('01014', 2)];
  return { mode: 'bus', service, towards: 'Stop 01014', minutes: 10, km: 2, stops, line: stops.map((s) => [s.lat, s.lng]) };
};
const plan = (...legs: TripLeg[]): TripPlan => ({ minutes: 20, walkMinutes: 0, changes: legs.length - 1, legs });
const ONE = plan(busLeg('155'));
const TWO = plan(busLeg('155'), busLeg('7'));
const T0 = 1_000_000;
const LATER = T0 + 8 * 60_000;

function fakeStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  const s = {
    data,
    getItem: jest.fn(async (k: string) => data.get(k) ?? null),
    setItem: jest.fn(async (k: string, v: string) => void data.set(k, v)),
  } satisfies KeyValueStorage & { data: Map<string, string> };
  return s;
}
const saved = (s: ReturnType<typeof fakeStorage>, key: string) => JSON.parse(s.data.get(key)!);

async function riding(s: KeyValueStorage, p: TripPlan) {
  const store = createQuestStore(s);
  await store.start(p, 'Home', T0);
  await store.dispatch({ type: 'board', at: T0, evidence: 'moving' });
  return store;
}

describe('questStore', () => {
  it('loads the saved collection and trip', async () => {
    const collection = { ...emptyCollection(), points: 42 };
    const trip = startTrip(ONE, 'Home', T0, collection);
    const store = createQuestStore(fakeStorage({ [COLLECTION]: JSON.stringify(collection), [TRIP]: JSON.stringify(trip) }));
    expect(await store.load()).toBe(true);
    expect(store.getCollection()).toEqual(collection);
    expect(store.getTrip()).toEqual(trip);
  });

  it.each(['{oops', 'null', '{}', '7'])('treats a saved value of %s as empty and allows writes', async (raw) => {
    const s = fakeStorage({ [COLLECTION]: raw, [TRIP]: raw });
    const store = createQuestStore(s);
    expect(await store.load()).toBe(true);
    expect(store.getCollection()).toEqual(emptyCollection());
    expect(store.getTrip()).toBeNull();
    await store.start(ONE, 'Home', T0);
    expect(saved(s, TRIP).to).toBe('Home');
    expect(saved(s, COLLECTION)).toEqual(emptyCollection());
  });

  it.each(['{oops', '{}', '7', JSON.stringify({ ...emptyCollection(), version: 2 })])(
    'backs up an unreadable saved value of %s before first writing over it', async (raw) => {
      const s = fakeStorage({ [COLLECTION]: raw, [TRIP]: raw });
      const store = createQuestStore(s);
      await store.start(ONE, 'Home', T0);
      expect(s.data.get('quest.collection.backup')).toBe(raw);
      expect(s.data.get('quest.activeTrip.backup')).toBe(raw);
      const keys = s.setItem.mock.calls.map(([k]) => k);
      expect(keys.indexOf('quest.collection.backup')).toBeLessThan(keys.indexOf(COLLECTION));
      expect(keys.indexOf('quest.activeTrip.backup')).toBeLessThan(keys.indexOf(TRIP));
      // Only once: later saves leave the backup alone.
      await store.dispatch({ type: 'board', at: T0, evidence: 'moving' });
      expect(s.setItem.mock.calls.filter(([k]) => k.endsWith('.backup'))).toHaveLength(2);
    });

  it('backs up nothing for a missing or empty value', async () => {
    const s = fakeStorage({ [TRIP]: 'null' });
    await createQuestStore(s).start(ONE, 'Home', T0);
    expect(s.setItem.mock.calls.filter(([k]) => k.endsWith('.backup'))).toEqual([]);
  });

  it('writes over unreadable data only once its backup is saved', async () => {
    const s = fakeStorage({ [COLLECTION]: '{oops' });
    let failing = true;
    s.setItem.mockImplementation(async (k, v) => {
      if (failing && k.endsWith('.backup')) throw new Error('write failed');
      s.data.set(k, v);
    });
    const store = createQuestStore(s);
    await store.start(ONE, 'Home', T0);
    expect(s.data.get(COLLECTION)).toBe('{oops');
    failing = false;
    await store.dispatch({ type: 'board', at: T0, evidence: 'moving' });
    expect(s.data.get('quest.collection.backup')).toBe('{oops');
    expect(saved(s, COLLECTION)).toEqual(emptyCollection());
  });

  it('drops a stored trip with another version', async () => {
    const trip = { ...startTrip(ONE, 'Home', T0, emptyCollection()), version: 2 };
    const store = createQuestStore(fakeStorage({ [TRIP]: JSON.stringify(trip) }));
    expect(await store.load()).toBe(true);
    expect(store.getTrip()).toBeNull();
  });

  it.each([COLLECTION, TRIP])('writes nothing while %s cannot be read, then recovers', async (bad) => {
    const collection = { ...emptyCollection(), points: 42 };
    const s = fakeStorage({ [COLLECTION]: JSON.stringify(collection) });
    let failing = true;
    s.getItem.mockImplementation(async (k) => {
      if (failing && k === bad) throw new Error('read failed');
      return s.data.get(k) ?? null;
    });
    const store = createQuestStore(s);
    const listener = jest.fn();
    store.subscribe(listener);

    expect(await store.load()).toBe(false);
    await store.start(ONE, 'Home', T0);
    expect(await store.dispatch({ type: 'tick', now: T0 })).toEqual([]);
    expect(s.setItem).not.toHaveBeenCalled();
    expect(store.getTrip()).toBeNull();
    expect(listener).not.toHaveBeenCalled();
    expect(store.isReady()).toBe(false);

    failing = false;
    expect(await store.load()).toBe(true);
    expect(store.isReady()).toBe(true);
    expect(store.getCollection().points).toBe(42);
    expect(listener).toHaveBeenCalled();
  });

  it('saves a leg award to the collection before saving the trip', async () => {
    const s = fakeStorage();
    const store = await riding(s, TWO);
    s.setItem.mockClear();
    const effects = await store.dispatch({ type: 'myStop', now: LATER });

    const award = effects.find((e) => e.type === 'leg')!.award;
    expect(award.points).toBeGreaterThan(0);
    expect(store.getCollection().points).toBe(award.points);
    expect(saved(s, COLLECTION).points).toBe(award.points);
    expect(saved(s, TRIP).leg).toBe(1);
    expect(s.setItem.mock.calls.map(([k]) => k)).toEqual([COLLECTION, TRIP]);
  });

  it('logs a closed trip and stores the trip as null', async () => {
    const s = fakeStorage();
    const store = await riding(s, ONE);
    const effects = await store.dispatch({ type: 'myStop', now: LATER });

    expect(effects.map((e) => e.type).filter((t) => t !== 'toast')).toEqual(['leg', 'close']);
    const close = effects.find((e) => e.type === 'close')!;
    expect(store.getTrip()).toBeNull();
    expect(s.data.get(TRIP)).toBe('null');
    expect(saved(s, COLLECTION).trips).toEqual([close.entry]);
    expect(saved(s, COLLECTION).points).toBe(close.entry.points);
  });

  it('without the game, keeps the trip going but nothing of it afterwards', async () => {
    const s = fakeStorage();
    const store = createQuestStore(s, { collects: false });
    await store.start(TWO, 'Home', T0);
    expect(saved(s, TRIP).to).toBe('Home');
    await store.dispatch({ type: 'board', at: T0, evidence: 'moving' });
    await store.dispatch({ type: 'myStop', now: LATER });
    await store.dispatch({ type: 'board', at: LATER, evidence: 'moving' });
    await store.dispatch({ type: 'myStop', now: LATER + 8 * 60_000 });
    expect(store.getTrip()).toBeNull();
    expect(store.getCollection()).toEqual(emptyCollection());
    expect(s.data.has(COLLECTION)).toBe(false);
    const result = store.getLastResult()!;
    expect(result.plan).toEqual(TWO);
    expect(result.newBadges).toEqual([]);
    expect(result.level).toBeUndefined();
    expect(result.totals).toMatchObject({
      minutes: 16, stops: 4, rides: [{ mode: 'bus', service: '155' }, { mode: 'bus', service: '7' }],
    });
  });

  it('stores a discarded trip as null without logging it', async () => {
    const s = fakeStorage();
    const store = createQuestStore(s);
    await store.start(ONE, 'Home', T0);
    expect(await store.dispatch({ type: 'endHere', now: T0 })).toEqual([]);
    expect(store.getTrip()).toBeNull();
    expect(s.data.get(TRIP)).toBe('null');
    expect(saved(s, COLLECTION)).toEqual(emptyCollection());
  });

  it('keeps the active trip when started again', async () => {
    const s = fakeStorage();
    const store = createQuestStore(s);
    await store.start(ONE, 'Home', T0);
    s.setItem.mockClear();
    await store.start(TWO, 'Work', T0 + 1);
    expect(store.getTrip()!.to).toBe('Home');
    expect(s.setItem).not.toHaveBeenCalled();
  });

  it('leaves the saved trip alone until the collection has been written', async () => {
    const s = fakeStorage();
    const store = await riding(s, ONE);
    const tripBefore = s.data.get(TRIP);
    s.setItem.mockRejectedValueOnce(new Error('disk full'));
    await store.dispatch({ type: 'myStop', now: LATER });
    expect(s.data.get(TRIP)).toBe(tripBefore);
    expect(store.getTrip()).toBeNull();

    await store.dispatch({ type: 'tick', now: LATER });
    expect(s.data.get(TRIP)).toBe(tripBefore); // no trip: nothing to do
    await store.start(ONE, 'Work', LATER);
    expect(saved(s, COLLECTION).trips).toHaveLength(1); // the next write carries the unsaved points
    expect(saved(s, TRIP).to).toBe('Work');
  });

  it('writes in call order when events overlap', async () => {
    const s = fakeStorage();
    const store = await riding(s, ONE);
    s.setItem.mockImplementationOnce(async (k, v) => {
      await new Promise((r) => setTimeout(r, 10)); // a slow first write must not land last
      s.data.set(k, v);
    });
    await Promise.all([
      store.dispatch({ type: 'tick', now: T0 + 60_000 }),
      store.dispatch({ type: 'myStop', now: LATER }),
    ]);
    expect(s.data.get(TRIP)).toBe('null');
    expect(saved(s, COLLECTION).trips).toHaveLength(1);
  });

  it('keeps the result of a closed trip in memory until dismissed', async () => {
    const s = fakeStorage();
    const store = await riding(s, TWO);
    await store.dispatch({ type: 'myStop', now: LATER });
    expect(store.getLastResult()).toBeNull();
    await store.dispatch({ type: 'board', at: LATER, evidence: 'moving' });
    await store.dispatch({ type: 'myStop', now: LATER + 8 * 60_000 });

    const result = store.getLastResult()!;
    expect(result.entry).toEqual(store.getCollection().trips[0]);
    // The first leg's award came from an earlier dispatch.
    expect(result.facts.firstRides).toEqual(['bus:155', 'bus:7']);
    expect(result.ridden).toHaveLength(2);
    expect(result.level).toBeUndefined();
    expect(result.newBadges).toEqual(['first', 'quick']);

    const restarted = createQuestStore(s);
    await restarted.load();
    expect(restarted.getLastResult()).toBeNull();

    const listener = jest.fn();
    store.subscribe(listener);
    store.dismissResult();
    expect(store.getLastResult()).toBeNull();
    expect(listener).toHaveBeenCalled();
  });

  it('brings a collection saved before badges had levels up to date, without calling its badges new', async () => {
    const { totals: _, ...old } = emptyCollection();
    const past = { at: T0, to: 'Home', legs: ['bus:1'], km: 12, points: 1, finished: true, noPoints: false };
    const s = fakeStorage({ [COLLECTION]: JSON.stringify({ ...old, points: 42, badges: ['first'], trips: Array(6).fill(past) }) });
    const store = await riding(s, ONE);
    expect(store.getCollection()).toMatchObject({ points: 42, badges: expect.arrayContaining(['first', 'regular', 'haul']) });
    await store.dispatch({ type: 'myStop', now: LATER });
    expect(store.getCollection().totals.finished).toBe(7);
    expect(store.getLastResult()!.newBadges).not.toContain('regular');
  });

  it('says when a trip reached a new level', async () => {
    const s = fakeStorage({ [COLLECTION]: JSON.stringify({ ...emptyCollection(), points: 290 }) });
    const store = await riding(s, ONE);
    await store.dispatch({ type: 'myStop', now: LATER });
    expect(store.getLastResult()!.level).toEqual({ from: 1, to: 2 });
  });

  it('lists only badges this trip newly earned, and drops the result when a trip starts', async () => {
    const store = await riding(fakeStorage(), ONE);
    await store.dispatch({ type: 'myStop', now: LATER });
    await store.start(ONE, 'Home', LATER);
    expect(store.getLastResult()).toBeNull();
    await store.dispatch({ type: 'board', at: LATER, evidence: 'moving' });
    await store.dispatch({ type: 'myStop', now: LATER + 8 * 60_000 });
    expect(store.getLastResult()!.newBadges).toEqual([]);
  });
});

describe('questStore sample trips', () => {
  const MIN = 60_000;
  const seeded = { ...emptyCollection(), points: 42, seen: ['bus:83151'], rode: ['bus:33'] };
  const RAW = JSON.stringify(seeded);
  /** The bundled sample ridden start to finish: walk, bus 33, walk, EW. */
  const rideAll = async (store: ReturnType<typeof createQuestStore>) => {
    await store.dispatch({ type: 'endWalk', now: T0 + MIN });
    await store.dispatch({ type: 'board', at: T0 + 2 * MIN, evidence: 'moving' });
    for (let i = 0; i < 4; i++) await store.dispatch({ type: 'devAdvance' });
    await store.dispatch({ type: 'myStop', now: T0 + 8 * MIN });
    await store.dispatch({ type: 'endWalk', now: T0 + 9 * MIN });
    await store.dispatch({ type: 'board', at: T0 + 10 * MIN, evidence: 'underground' });
    for (let i = 0; i < 4; i++) await store.dispatch({ type: 'devAdvance' });
    return store.dispatch({ type: 'myStop', now: T0 + 22 * MIN });
  };

  it('starts the bundled sample plan, marked as a sample', async () => {
    const store = createQuestStore(fakeStorage({ [COLLECTION]: RAW }));
    await store.startSample(T0);
    expect(store.getTrip()).toMatchObject({ sample: true, startedAt: T0, to: 'Tampines' });
    expect(store.getTrip()!.plan.legs.map((l) => l.service)).toEqual(['', '33', '', 'EW']);
  });

  it('plays to the result without touching the saved collection', async () => {
    const s = fakeStorage({ [COLLECTION]: RAW });
    const store = createQuestStore(s);
    await store.startSample(T0);
    const effects = await rideAll(store);

    expect(effects.some((e) => e.type === 'close')).toBe(true);
    expect(store.getTrip()).toBeNull();
    expect(s.data.get(COLLECTION)).toBe(RAW);
    expect(store.getCollection()).toEqual(seeded);
    const result = store.getLastResult()!;
    expect(result.sample).toBe(true);
    expect(result.entry.finished).toBe(true);
    expect(result.newBadges).toEqual([]);
    expect(result.facts.km).toBeGreaterThan(0);
    expect(result.level).toBeUndefined();
  });

  it('ends early without touching the saved collection', async () => {
    const s = fakeStorage({ [COLLECTION]: RAW });
    const store = createQuestStore(s);
    await store.startSample(T0);
    await store.dispatch({ type: 'endWalk', now: T0 + MIN });
    await store.dispatch({ type: 'board', at: T0 + 2 * MIN, evidence: 'moving' });
    await store.dispatch({ type: 'devAdvance' });
    const effects = await store.dispatch({ type: 'endHere', now: T0 + 4 * MIN });

    expect(effects.map((e) => e.type)).toContain('close');
    expect(s.data.get(COLLECTION)).toBe(RAW);
    expect(store.getLastResult()!.sample).toBe(true);
  });

  it('closes on expiry without touching the saved collection', async () => {
    const s = fakeStorage({ [COLLECTION]: RAW });
    const store = createQuestStore(s);
    await store.startSample(T0);
    await store.dispatch({ type: 'endWalk', now: T0 + MIN });
    await store.dispatch({ type: 'board', at: T0 + 2 * MIN, evidence: 'moving' });
    await store.dispatch({ type: 'tick', now: T0 + 7 * 60 * MIN });
    expect(store.getTrip()).toBeNull();
    expect(s.data.get(COLLECTION)).toBe(RAW);
  });

  it('is ignored while a trip is under way, and a real trip is ignored while a sample is', async () => {
    const s = fakeStorage({ [COLLECTION]: RAW });
    const store = createQuestStore(s);
    await store.start(ONE, 'Home', T0);
    await store.startSample(T0 + 1);
    expect(store.getTrip()).toMatchObject({ to: 'Home' });
    expect(store.getTrip()!.sample).toBeUndefined();

    const other = createQuestStore(fakeStorage());
    await other.startSample(T0);
    await other.start(ONE, 'Home', T0 + 1);
    expect(other.getTrip()).toMatchObject({ sample: true });
  });

  it('never writes the collection on a fresh install: the key stays absent', async () => {
    const s = fakeStorage();
    const store = createQuestStore(s);
    await store.startSample(T0);
    await rideAll(store);
    expect(store.getLastResult()!.sample).toBe(true);
    expect(s.data.has(COLLECTION)).toBe(false);
    expect(s.setItem.mock.calls.map(([k]) => k)).not.toContain(COLLECTION);
  });

  it('neither backs up nor writes over an unreadable collection, which a real trip then backs up', async () => {
    const s = fakeStorage({ [COLLECTION]: '{oops' });
    const store = createQuestStore(s);
    await store.startSample(T0);
    await rideAll(store);
    expect(s.data.get(COLLECTION)).toBe('{oops');
    expect(s.data.has('quest.collection.backup')).toBe(false);
    expect(s.setItem.mock.calls.map(([k]) => k).filter((k) => k.startsWith('quest.collection'))).toEqual([]);

    await store.start(ONE, 'Home', T0 + 60 * MIN);
    expect(s.data.get('quest.collection.backup')).toBe('{oops');
    expect(saved(s, COLLECTION)).toEqual(emptyCollection());
  });

  it('keeps a real trip earning as before', async () => {
    const s = fakeStorage();
    const store = await riding(s, ONE);
    await store.dispatch({ type: 'myStop', now: LATER });
    expect(saved(s, COLLECTION).points).toBeGreaterThan(0);
    expect(store.getLastResult()!.sample).toBeUndefined();
  });
});

describe('questStore erase', () => {
  const RAW = JSON.stringify({ ...emptyCollection(), points: 42, seen: ['bus:83151'] });

  it('erases progress and old copies for good', async () => {
    const s = fakeStorage({ [COLLECTION]: RAW, 'quest.collection.backup': '{oops' });
    const store = createQuestStore(s);
    expect(await store.erase()).toBe(true);
    expect(store.getCollection()).toEqual(emptyCollection());
    expect(saved(s, COLLECTION)).toEqual(emptyCollection());
    expect(s.data.get('quest.collection.backup')).toBe('null');
    expect(s.data.has('quest.activeTrip.backup')).toBe(false);
  });

  it('changes nothing during a trip, or when the phone will not save', async () => {
    const s = fakeStorage({ [COLLECTION]: RAW });
    const store = createQuestStore(s);
    await store.start(ONE, 'Home', T0);
    expect(await store.erase()).toBe(false);
    expect(store.getCollection().points).toBe(42);

    const full = fakeStorage({ [COLLECTION]: RAW });
    const other = createQuestStore(full);
    await other.load();
    full.setItem.mockRejectedValueOnce(new Error('full'));
    expect(await other.erase()).toBe(false);
    expect(other.getCollection().points).toBe(42);
    expect(await other.erase()).toBe(true);
  });
});
