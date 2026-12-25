import { useMemo } from 'react';
import { useColorScheme } from 'react-native';
import { lineLook } from '../lib/mapLayers';
import { mapColors, osmStyle } from '../lib/osmStyle';

/** The home and ride maps, light or dark with the phone. Key the map by `mode`: it is drawn afresh when that changes. */
export function useMapLook() {
  const mode = useColorScheme() === 'dark' ? 'dark' : 'light';
  return useMemo(() => ({ mode, colors: mapColors(mode), look: lineLook(mapColors(mode)), style: osmStyle(mode) }), [mode]);
}
