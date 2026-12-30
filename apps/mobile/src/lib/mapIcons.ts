import { lightApp } from './flavour';
import type { MapMode } from './osmStyle';

// Drawn by scripts/build-map-icons.mjs.

export const FACING_ICON = { facing: require('../../assets/map/facing.png') as number };

/** A shortcut of the rider's, as GateMark draws it. */
export const SHORTCUT_ICONS: Record<MapMode, Record<string, number>> = {
  light: { 'shortcut-light': require('../../assets/map/shortcut-light.png') },
  dark: { 'shortcut-dark': require('../../assets/map/shortcut-dark.png') },
};

/** The names are those that exploreLook asks for. */
export const MAP_ICONS: Record<MapMode, Record<string, number>> = {
  light: {
    'exit-light': require('../../assets/map/exit-light.png'),
    'picked-exit-light': lightApp ? require('../../assets/map/plain-exit-light.png') : require('../../assets/map/picked-exit-light.png'),
    'pin-light': require('../../assets/map/pin-light.png'),
    'plate-ns-light': require('../../assets/map/plate-ns-light.png'),
    'plate-ew-light': require('../../assets/map/plate-ew-light.png'),
    'plate-ne-light': require('../../assets/map/plate-ne-light.png'),
    'plate-cc-light': require('../../assets/map/plate-cc-light.png'),
    'plate-dt-light': require('../../assets/map/plate-dt-light.png'),
    'plate-te-light': require('../../assets/map/plate-te-light.png'),
    'plate-lrt-light': require('../../assets/map/plate-lrt-light.png'),
  },
  dark: {
    'exit-dark': require('../../assets/map/exit-dark.png'),
    'picked-exit-dark': lightApp ? require('../../assets/map/plain-exit-dark.png') : require('../../assets/map/picked-exit-dark.png'),
    'pin-dark': require('../../assets/map/pin-dark.png'),
    'plate-ns-dark': require('../../assets/map/plate-ns-dark.png'),
    'plate-ew-dark': require('../../assets/map/plate-ew-dark.png'),
    'plate-ne-dark': require('../../assets/map/plate-ne-dark.png'),
    'plate-cc-dark': require('../../assets/map/plate-cc-dark.png'),
    'plate-dt-dark': require('../../assets/map/plate-dt-dark.png'),
    'plate-te-dark': require('../../assets/map/plate-te-dark.png'),
    'plate-lrt-dark': require('../../assets/map/plate-lrt-dark.png'),
  },
};
