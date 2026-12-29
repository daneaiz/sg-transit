import { validateStyleMin } from '@maplibre/maplibre-gl-style-spec';
import { theme } from '@transport/shared';
import { mapColors, osmStyle } from './osmStyle';

const landmarks = (s: ReturnType<typeof osmStyle>) => s.layers.filter((l) => 'source-layer' in l && l['source-layer'] === 'poi');

describe.each(['light', 'dark'] as const)('osmStyle, %s', (mode) => {
  const style = osmStyle(mode);
  it('is a style the map can read', () => expect(validateStyleMin(style)).toEqual([]));
  it('names buildings only where asked to', () => {
    expect(landmarks(style)).toEqual([]);
    const named = osmStyle(mode, { stationNamesUntil: 14.5, buildings: true });
    expect(landmarks(named)).toHaveLength(2);
    expect(validateStyleMin(named)).toEqual([]);
  });
  it('dims the names of areas and stations only where asked to', () => {
    const colours = (s: ReturnType<typeof osmStyle>) => ['place', 'station-name'].map((id) => (s.layers.find((l) => l.id === id)!.paint as any)['text-color']);
    const ink = mapColors(mode).ink;
    expect(colours(style)).toEqual([ink, ink]);
    const quiet = osmStyle(mode, { quiet: true });
    expect(colours(quiet)).not.toContain(ink);
    expect(validateStyleMin(quiet)).toEqual([]);
  });
  it('leaves out the names of stations a map has signs of its own for', () => {
    const named = (s: ReturnType<typeof osmStyle>) => (s.sources['station-names'] as any).data.features.map((f: any) => f.properties.name);
    const some = osmStyle(mode, { without: ['Bishan'] });
    expect(named(style)).toContain('Bishan Stn');
    expect(named(some)).toEqual(named(style).filter((n: string) => n !== 'Bishan Stn'));
  });
  it('lies on the ground the screens draw behind it', () => {
    expect(style.layers[0]).toMatchObject({ type: 'background', paint: { 'background-color': mapColors(mode).ground } });
  });
});

it('mapColors follows the mode', () => {
  expect(mapColors('light')).toBe(theme.map);
  expect(mapColors('dark')).toBe(theme.mapDark);
});
