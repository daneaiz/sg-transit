import { validateStyleMin } from '@maplibre/maplibre-gl-style-spec';
import { theme } from '@transport/shared';
import { mapColors, osmStyle } from './osmStyle';

describe.each(['light', 'dark'] as const)('osmStyle, %s', (mode) => {
  const style = osmStyle(mode);
  it('is a style the map can read', () => expect(validateStyleMin(style)).toEqual([]));
  it('lies on the ground the screens draw behind it', () => {
    expect(style.layers[0]).toMatchObject({ type: 'background', paint: { 'background-color': mapColors(mode).ground } });
  });
});

it('mapColors follows the mode', () => {
  expect(mapColors('light')).toBe(theme.map);
  expect(mapColors('dark')).toBe(theme.mapDark);
});
