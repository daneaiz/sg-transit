import { islandPadding, litPairs, locateTarget, networkPairs, oneMapStyle, stopsGeoJSON } from './mapData';

const stop = (code: string, lat: number, lng: number) => ({ code, name: `Stop ${code}`, road: 'Road', lat, lng });

it('islandPadding leaves twice as much spare height below the island as above', () => {
  const p = islandPadding({ width: 390, height: 500 }, 100);
  const spare = 500 - 100 - 390 * (0.28 / 0.44);
  expect(p.top).toBeCloseTo(100 + spare / 3);
  expect(p.bottom).toBeCloseTo((spare * 2) / 3);
  expect(islandPadding({ width: 390, height: 200 }, 100)).toMatchObject({ top: 100, bottom: 0 });
});

describe('networkPairs', () => {
  const [a, b, c, far] = [stop('1', 1.3, 103.8), stop('2', 1.305, 103.8), stop('3', 1.31, 103.8), stop('4', 1.4, 103.8)];
  const route = (...stops: string[]) => ({ stops, km: stops.map((_, i) => i) });
  const pairs = networkPairs({ '10': [route('1', '2', '3'), route('3', '2', '1')], '20': [route('2', '3', '4')] }, [a, b, c, far]);
  it('has each pair once, whichever way buses run, without long gaps', () => expect(pairs).toEqual([[a, b], [b, c]]));
  it('lights a pair once both its stops are collected', () =>
    expect(litPairs(pairs, new Set(['2', '3']))).toEqual([[b, c]]));
});

describe('stopsGeoJSON', () => {
  const fc = stopsGeoJSON([stop('01012', 1.296, 103.85), stop('83139', 1.3, 103.9)]);
  it('is a FeatureCollection of Points', () => {
    expect(fc.type).toBe('FeatureCollection');
    expect(fc.features).toHaveLength(2);
    expect(fc.features[0].geometry.type).toBe('Point');
  });
  it('uses [lng, lat] order', () => expect((fc.features[0].geometry as GeoJSON.Point).coordinates).toEqual([103.85, 1.296]));
  it('keeps code as a string incl. leading zero', () => {
    expect(fc.features[0].properties).toEqual({ code: '01012', name: 'Stop 01012' });
    expect(typeof fc.features[0].properties?.code).toBe('string');
  });
});

describe('oneMapStyle', () => {
  const s = oneMapStyle() as any;
  it('has one raster source with the OneMap tiles', () => {
    const srcs = Object.values(s.sources) as any[];
    expect(srcs).toHaveLength(1);
    expect(srcs[0]).toMatchObject({
      type: 'raster',
      tiles: ['https://www.onemap.gov.sg/maps/tiles/Grey/{z}/{x}/{y}.png'],
      tileSize: 256,
      minzoom: 10,
      maxzoom: 19,
    });
    expect(srcs[0].attribution).toContain('OneMap');
    expect(srcs[0].attribution).toContain('Singapore Land Authority');
  });
  it('has one raster layer on that source', () => {
    expect(s.version).toBe(8);
    expect(s.layers).toHaveLength(1);
    expect(s.layers[0].type).toBe('raster');
    expect(s.layers[0].source).toBe(Object.keys(s.sources)[0]);
  });
});

describe('locateTarget', () => {
  it('flies to a Singapore device at zoom 16', () =>
    expect(locateTarget({ lat: 1.304, lng: 103.832 })).toEqual({ center: [103.832, 1.304], zoom: 16 }));
  it('falls back to Singapore centre for a San Francisco device', () =>
    expect(locateTarget({ lat: 37.77, lng: -122.42 })).toEqual({ center: [103.8198, 1.3521], zoom: 11 }));
  it('falls back when no device', () => expect(locateTarget(null)).toEqual({ center: [103.8198, 1.3521], zoom: 11 }));
});
