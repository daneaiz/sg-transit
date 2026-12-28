import { useMemo } from 'react';
import { lineLook } from '../lib/mapLayers';
import { mapColors, osmStyle } from '../lib/osmStyle';
import { useMode } from './useSettings';

/** How a map is drawn, light or dark. Key the map by `mode`: it is drawn afresh when that changes. quiet: with dim names of areas, stations and roads. */
export function useMapLook(quiet = false) {
  const mode = useMode();
  return useMemo(() => ({ mode, colors: mapColors(mode), look: lineLook(mapColors(mode)), style: osmStyle(mode, { quiet }) }), [mode, quiet]);
}
