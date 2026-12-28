import { couldntUpdateLabel, isStale, nextBusesText, nextBusPlace, staleTimesLabel, timesGrey, busesNote, crowdLabel, deckLabel, lineCodeFromDataMall, stopTitle, updatedLabel, rowLabels, servedBothWays, steadyKeys, timesMissing, towards } from './stopView';
import { ServerError } from '../api';

const stop = { code: '83139', name: 'Blk 1', road: 'Some Rd', lat: 1, lng: 1 };

describe('stopTitle', () => {
  it('uses the stop name', () => expect(stopTitle(stop, '83139')).toBe('Blk 1'));
  it('handles unlisted stops', () =>
    expect(stopTitle(undefined, '99999')).toBe('Stop 99999 (no longer listed)'));
});

describe('isStale', () => {
  it('is not stale at exactly 120000', () => expect(isStale(120000, 0)).toBe(false));
  it('is stale at 120001', () => expect(isStale(120001, 0)).toBe(true));
  it('is not stale before first success', () => expect(isStale(5, undefined)).toBe(false));
});

describe('nextBusPlace', () => {
  const bus = (minutes: number, at?: { lat: number; lng: number }) =>
    ({ eta: new Date(minutes * 60_000).toISOString(), load: 'SEA' as const, wheelchair: true, type: 'SD' as const, ...at });
  const place = (...next: ReturnType<typeof bus>[]) => nextBusPlace({ service: '24', operator: '', operating: true, next }, 10 * 60_000);
  const [here, there] = [{ lat: 1.32, lng: 103.89 }, { lat: 1.35, lng: 103.85 }];
  it('is where the first bus still to come is', () => {
    expect(place(bus(14, here), bus(23, there))).toEqual({ ...here, minutes: 4, eta: 14 * 60_000 });
    expect(place(bus(5, here), bus(14, there))).toEqual({ ...there, minutes: 4, eta: 14 * 60_000 });
  });
  it('is not known when that one is not tracked, or none is due', () => {
    expect(place(bus(14), bus(23, there))).toBeNull();
    expect(place(bus(14, { lat: 0, lng: 0 }))).toBeNull();
    expect(place()).toBeNull();
  });
});

describe('updatedLabel', () => {
  it('shows seconds', () => expect(updatedLabel(10_000, 0, undefined)).toBe('Updated 10 s ago'));
  it('never shows negative seconds', () => expect(updatedLabel(0, 5000, undefined)).toBe('Updated 0 s ago'));
  it('shows minutes on error', () =>
    expect(updatedLabel(180_000, 0, new Error('x'))).toBe("Couldn't update. Last updated 3 min ago"));
  it('shows 0 min just after a success', () =>
    expect(updatedLabel(20_000, 0, new Error('x'))).toBe("Couldn't update. Last updated 0 min ago"));
  it('handles error before any success', () =>
    expect(updatedLabel(1000, undefined, new Error('x'))).toBe("Couldn't update."));
  it('is empty while loading', () => expect(updatedLabel(1000, undefined, undefined)).toBe(''));
});

describe('crowdLabel', () => {
  it('names only buses without seats', () => {
    expect(crowdLabel('SEA')).toBeNull();
    expect(crowdLabel('SDA')).toBe('Standing');
    expect(crowdLabel('LSD')).toBe('Packed');
  });
});

describe('deckLabel', () => {
  it('names each kind of bus', () => {
    expect([deckLabel('SD'), deckLabel('DD'), deckLabel('BD')]).toEqual(['Single', 'Double', 'Bendy']);
  });
});

describe('busesNote', () => {
  const row = (operating: boolean, ...wheelchair: boolean[]) => ({
    service: '1', operator: '', operating,
    next: wheelchair.map((w) => ({ eta: '', load: 'SEA' as const, wheelchair: w, type: 'SD' as const })),
  });
  it('mentions wheelchairs only when every bus takes them', () => {
    expect(busesNote([row(true, true, true)])).toContain('All take wheelchairs');
    expect(busesNote([row(true, true), row(true, false)])).not.toContain('wheelchairs');
  });
  it('says nothing when no bus is due', () => expect(busesNote([row(false)])).toBeNull());
});

describe('lineCodeFromDataMall', () => {
  it('takes the first two letters', () => {
    expect(lineCodeFromDataMall('NEL')).toBe('NE');
    expect(lineCodeFromDataMall('NSL')).toBe('NS');
    expect(lineCodeFromDataMall('CCL')).toBe('CC');
  });
});

describe('couldntUpdateLabel', () => {
  it('shows minutes since last success', () =>
    expect(couldntUpdateLabel(185_000, 0)).toBe("Couldn't update. Times are 3 min old"));
  it('says under a minute as 0 min', () =>
    expect(couldntUpdateLabel(20_000, 0)).toBe("Couldn't update. Times are 0 min old"));
  it('has no time when never succeeded', () =>
    expect(couldntUpdateLabel(20_000, undefined)).toBe("Couldn't update"));
});

it('staleTimesLabel says how old the times are', () => {
  expect(staleTimesLabel(185_000, 0)).toBe("Times are 3 min old. Couldn't update.");
  expect(staleTimesLabel(20_000, 0)).toBe("Couldn't update these times.");
});

describe('nextBusesText', () => {
  const row = (operating: boolean, ...mins: number[]) => ({
    service: '1', operator: '', operating,
    next: mins.map((m) => ({ eta: new Date(m * 60_000).toISOString(), load: 'SEA' as const, wheelchair: true, type: 'SD' as const })),
  });
  it('puts the next bus first', () => {
    expect(nextBusesText(row(true, 6, 20, 35), 0)).toEqual({ first: 'In 6 min', rest: ', then 20 and 35' });
    expect(nextBusesText(row(true, 1), 0)).toEqual({ first: 'Arriving now', rest: '' });
  });
  it('keeps a bus that is at the stop', () =>
    expect(nextBusesText(row(true, -1, 1, 12), 0)).toEqual({ first: 'Arriving now', rest: ', then 1 and 12' }));
  it('is null when none are due', () => expect(nextBusesText(row(false, 6), 0)).toBeNull());
});

describe('timesGrey', () => {
  it('is false when fresh and no error', () => expect(timesGrey(1000, 0, undefined)).toBe(false));
  it('is true on error', () => expect(timesGrey(1000, 0, new Error('x'))).toBe(true));
  it('is true when stale', () => expect(timesGrey(130_000, 0, undefined)).toBe(true));
});

describe('rowLabels', () => {
  const stopsList = [
    { code: '52009', name: 'Toa Payoh Int', road: 'Lor 6 Toa Payoh', lat: 1.33, lng: 103.85 },
    { code: '84009', name: 'Bedok Int', road: 'Bedok Nth Dr', lat: 1.32, lng: 103.93 },
  ];
  const row = (service: string, destination?: string) => ({ service, operator: 'SBST', destination, next: [], operating: true });

  it('gives unique keys and names the destination only for a service listed twice', () => {
    const out = rowLabels([row('155', '52009'), row('155', '84009'), row('10', '75009')], stopsList);
    expect(new Set(out.map((o) => o.key)).size).toBe(3);
    expect(out.map((o) => o.to)).toEqual(['Toa Payoh Int', 'Bedok Int', undefined]);
  });

  it('falls back to the stop code when the destination is not in the stop list', () => {
    expect(rowLabels([row('155', '99999'), row('155', '84009')], stopsList)[0].to).toBe('Stop 99999');
  });

  it('gives unique keys even when duplicates have no destination', () => {
    const out = rowLabels([row('155'), row('155')], stopsList);
    expect(out[0].key).not.toBe(out[1].key);
    expect(out.map((o) => o.to)).toEqual([undefined, undefined]);
  });
});

describe('the rows of the Stop screen', () => {
  const list = [{ code: '84009', name: 'Bedok Int', road: 'Bedok Nth Dr', lat: 1.32, lng: 103.93 }];
  const row = (service: string, destination?: string) => ({ service, operator: 'SBST', destination, next: [], operating: true });

  it('say where the bus says it is going', () => expect(towards(row('155', '84009'), '99999', list)).toBe('Bedok Int'));
  it('or where its route ends, when it does not say', () => expect(towards(row('155'), '84009', list)).toBe('Bedok Int'));
  it('or nothing', () => expect(towards(row('155'), undefined, list)).toBeUndefined());
  it('give the code of a stop that is not listed', () => expect(towards(row('155', '99999'), undefined, list)).toBe('Stop 99999'));

  it('keep their keys when another bus comes or a destination becomes known', () => {
    expect(steadyKeys([row('40'), row('155', '52009'), row('155', '84009')])).toEqual(['40|0', '155|0', '155|1']);
    expect(steadyKeys([row('30'), row('40', '84009'), row('155')])).toEqual(['30|0', '40|0', '155|0']);
  });
});

describe('timesMissing', () => {
  const noon = Date.parse('2027-01-10T12:00:00+08:00');
  const night = Date.parse('2027-01-10T02:00:00+08:00');
  const answer = (...services: { service: string; operator: string; next: never[] }[]) => ({ data: { stop: '1', fetchedAt: '', services } });
  const bus = { eta: '2027-01-10T12:05:00+08:00', load: 'SEA' as const, wheelchair: true, type: 'SD' as const };

  it('when LTA answers with no buses at all in the daytime', () => {
    expect(timesMissing(answer(), ['40'], noon, false)).toBe(true);
    expect(timesMissing(answer({ service: '40', operator: '', next: [] }), ['40'], noon, false)).toBe(true);
    expect(timesMissing(answer(), ['225G'], noon, false)).toBe(true);
  });
  it('not when any bus has a time', () => {
    const data = { stop: '1', fetchedAt: '', services: [{ service: '61', operator: '', next: [bus] }] };
    expect(timesMissing({ data }, ['40', '61'], noon, true)).toBe(false);
  });
  it('not at night, when no buses is the truth, unless maintenance is on', () => {
    expect(timesMissing(answer(), ['40'], night, false)).toBe(false);
    expect(timesMissing(answer(), ['40'], night, true)).toBe(true);
  });
  it('not at a stop with only peak-hour or short services, or none', () => {
    expect(timesMissing(answer(), ['12e', '41A', '651'], noon, false)).toBe(false);
    expect(timesMissing(answer(), undefined, noon, true)).toBe(false);
  });
  it('when the server could not get them, but not when the phone is offline or still loading', () => {
    expect(timesMissing({ error: new ServerError('x') }, ['40'], night, false)).toBe(true);
    expect(timesMissing({ error: new Error('offline') }, ['40'], noon, false)).toBe(false);
    expect(timesMissing({}, ['40'], noon, false)).toBe(false);
  });
});

describe('servedBothWays', () => {
  it('knows a stop that a bus calls at both ways', () => expect(servedBothWays('10499')).toBe(true));
  it('leaves out the usual stop, and one that is not known', () => {
    expect(servedBothWays('01012')).toBe(false);
    expect(servedBothWays('99999')).toBe(false);
  });
});
