import { GeoJSONSource, Images, Layer } from '@maplibre/maplibre-react-native';
import { useMemo } from 'react';
import type { Point } from '@transport/shared';
import { useChase } from '../hooks/useChase';
import { useFacing } from '../hooks/useFacing';
import { pointsGeoJSON } from '../lib/mapData';
import { FACING_ICON } from '../lib/mapIcons';
import { FACING, type LineLook } from '../lib/mapLayers';

/** The rider on a map: a red dot in its light, with an arrow the way the phone is facing. Drawn by itself, so that only this is drawn again as it turns. */
export function MeMark({ at, look }: { at: Point | null; look: LineLook }) {
  const here = useMemo(() => pointsGeoJSON(at ? [at] : []), [at]);
  const { facing, known } = useFacing(at !== null);
  const turned = useChase(facing, 0.5, !known);
  return (
    <>
      <Images images={FACING_ICON} />
      <GeoJSONSource id="me" data={here}>
        <Layer id="me-halo" type="circle" style={look.halo} />
        <Layer id="me-facing" type="symbol" style={{ ...FACING, iconRotate: turned, iconOpacity: known ? 1 : 0 }} />
        <Layer id="me-dot" type="circle" style={look.me} />
      </GeoJSONSource>
    </>
  );
}
