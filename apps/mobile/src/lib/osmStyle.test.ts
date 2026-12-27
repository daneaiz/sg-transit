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
  it('lies on the ground the screens draw behind it', () => {
    expect(style.layers[0]).toMatchObject({ type: 'background', paint: { 'background-color': mapColors(mode).ground } });
  });
});

it('mapColors follows the mode', () => {
  expect(mapColors('light')).toBe(theme.map);
  expect(mapColors('dark')).toBe(theme.mapDark);
});
