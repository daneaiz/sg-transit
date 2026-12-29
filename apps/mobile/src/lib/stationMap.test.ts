import { distanceKm, stationExits, stations } from '@transport/shared';
import { validateStyleMin } from '@maplibre/maplibre-gl-style-spec';
import { MAP_ICONS } from './mapIcons';
import { exploreLook, signLook } from './mapLayers';
import { mapColors } from './osmStyle';
import { closestPicked, closestTo, exitDots, exitsFrom, findStation, pickedPoint, stationBounds, stationDots, stationNumbers } from './stationMap';

const macpherson = findStation('MacPherson')!;

it('picks the stop or station closest to the middle of the map', () => {
  const exitC = pickedPoint({ stop: '70251' })!;
  expect(closestPicked(exitC, 16)).toEqual({ stop: '70251' });
  expect(closestPicked(macpherson, 16)).toEqual({ station: 'MacPherson' });
  // Too far out to see the stops.
  expect(closestPicked(exitC, 13)).toEqual({ station: 'MacPherson' });
  // Out at sea.
  expect(closestPicked({ lat: 1.15, lng: 104.1 }, 16)).toBeNull();
  expect(pickedPoint(null)).toBeUndefined();
});

it('puts number plates side by side, centred on the station', () => {
  const slots = (name: string) => stationNumbers([findStation(name)!]).features.map((f) => [f.properties.code, f.properties.slot]);
  expect(slots('Hume')).toEqual([['DT4', 0]]);
  expect(slots('MacPherson')).toEqual([['CC10', -1], ['DT26', 1]]);
  expect(slots('Dhoby Ghaut')).toEqual([['CC1', -2], ['NE6', 0], ['NS24', 2]]);
});

it('puts the numbers in a row beside a station, on the left where another station is close by on the right', () => {
  expect(stationNumbers([findStation('Dhoby Ghaut')!]).features.map((f) => f.properties.nth)).toEqual([-3, -2, -1]);
  expect(stationNumbers([macpherson]).features.map((f) => f.properties.nth)).toEqual([0, 1]);
});

it('has only the stations asked for, where they are said to be', () => {
  const moved = { ...macpherson, lat: 1.3 };
  expect(stationDots(new Set(), [moved]).features).toMatchObject([{ geometry: { coordinates: [macpherson.lng, 1.3] }, properties: { station: 'MacPherson' } }]);
});

it.each(['light', 'dark'] as const)('has a plate for every station number, %s', (mode) => {
  const lines = new Set(stationNumbers(stations).features.map((f) => `plate-${f.properties.line}-${mode}`));
  expect(Object.keys(MAP_ICONS[mode])).toEqual(expect.arrayContaining([...lines]));
});

it('gives every station a number but the two on Sentosa', () => {
  expect(stationDots(new Set()).features.filter((f) => !f.properties.numbered).map((f) => f.properties.station)).toEqual(['Beach', 'Imbiah']);
});

it('knows the exits of all but those two, each within reach of its station', () => {
  expect(stations.filter((s) => !stationExits[s.name]).map((s) => s.name)).toEqual(['Beach', 'Imbiah']);
  for (const [name, exits] of Object.entries(stationExits)) {
    for (const e of exits) expect(distanceKm(findStation(name)!, e)).toBeLessThan(0.7);
  }
});

describe('exitsFrom', () => {
  it('has the closest first', () => {
    const c = stationExits.MacPherson.find((e) => e.code === 'C')!;
    const exits = exitsFrom('MacPherson', c);
    expect(exits[0]).toMatchObject({ code: 'C', km: 0 });
    expect(exits.map((e) => e.km)).toEqual([...exits.map((e) => e.km!)].sort((a, b) => a - b));
  });
  it('keeps their own order, with no distances, when the rider is not found or far off', () => {
    for (const me of [null, undefined, { lat: 1.35, lng: 103.89 }, { lat: 37.77, lng: -122.42 }]) {
      expect(exitsFrom('MacPherson', me).map((e) => [e.code, e.km])).toEqual(['A', 'B', 'C', 'D', 'E'].map((c) => [c, undefined]));
    }
  });
  it('is empty where none are listed', () => expect(exitsFrom('Beach', null)).toEqual([]));
});

it('fits the exits, and the rider only when close by', () => {
  const [w, s, e, n] = stationBounds(macpherson, null);
  for (const x of stationExits.MacPherson) {
    expect(x.lng >= w && x.lng <= e && x.lat >= s && x.lat <= n).toBe(true);
  }
  const south = { lat: macpherson.lat - 0.004, lng: macpherson.lng };
  expect(stationBounds(macpherson, south)[1]).toBe(south.lat);
  expect(stationBounds(macpherson, { lat: 1.45, lng: 103.8 })).toEqual([w, s, e, n]);
});

it('takes the closest of several things under a finger', () => {
  const dots = exitDots(['MacPherson']).features;
  const [lng, lat] = dots[3].geometry.coordinates;
  expect(closestTo(dots, [lng, lat])).toBe(dots[3]);
  expect(closestTo([], [lng, lat])).toBeUndefined();
});

describe.each(['light', 'dark'] as const)('exploreLook, %s', (mode) => {
  it.each([true, false])('is a style the map can read, faded %s', (faded) => {
    const look = exploreLook(mode, mapColors(mode), faded);
    const high = signLook(mode, mapColors(mode), 'high'), beside = signLook(mode, mapColors(mode), 'beside');
    const kebab = (o: object, keep: RegExp) => Object.fromEntries(
      Object.entries(o).map(([k, v]) => [k.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`), v]).filter(([k]) => keep.test(k as string)),
    );
    const paint = /color|opacity|halo|^circle/;
    const layout = /^(?!.*(color|opacity|halo|^circle))/;
    const layers = Object.entries({ stop: look.stop, station: look.station, pickedStation: look.pickedStation, pin: look.pin, exit: look.exit, pickedExit: look.pickedExit, name: look.name, number: look.number, highName: high.name, highNumber: high.number, besideName: beside.name, besideNumber: beside.number })
      .map(([id, style]) => ({
        id, source: 'x', type: 'circleRadius' in style ? 'circle' : 'symbol', paint: kebab(style, paint), layout: kebab(style, layout),
      }));
    const style: any = {
      version: 8, glyphs: 'https://a.b/{fontstack}/{range}.pbf', layers,
      sources: { x: { type: 'geojson', data: { type: 'FeatureCollection', features: [] } } },
    };
    expect(validateStyleMin(style)).toEqual([]);
  });
});
