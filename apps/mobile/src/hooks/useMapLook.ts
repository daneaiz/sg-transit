import { useMemo } from 'react';
import { lineLook } from '../lib/mapLayers';
import { mapColors, osmStyle } from '../lib/osmStyle';
import { useMode } from './useSettings';

/** The home and ride maps, light or dark. Key the map by `mode`: it is drawn afresh when that changes. */
export function useMapLook() {
  const mode = useMode();
  return useMemo(() => ({ mode, colors: mapColors(mode), look: lineLook(mapColors(mode)), style: osmStyle(mode) }), [mode]);
}
