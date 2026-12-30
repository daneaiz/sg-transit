import { lightApp } from '../../lib/flavour';
import { openSettings } from '../../lib/openSettings';
import type { LocationState } from '../../lib/tripLocation';
import { Fold } from '../ui/Fold';
import { TripNotice } from './TripNotice';

/** Asks for the location a trip needs. Nothing once it is allowed. */
export function LocationBanner({ state, onAllow }: { state: LocationState; onAllow(): void }) {
  if (state === 'granted' || state === 'unknown') return <Fold>{null}</Fold>;
  const { message, action, onPress } = {
    ask: {
      message:
        "Trips use your location while the app is open to know when your bus starts moving and which stop you're at. It's only used to plan your trip and is not saved.",
      action: 'Allow location',
      onPress: onAllow,
    },
    denied: { message: lightApp ? 'Location is off, so trips go by the clock.' : 'Location is off, so trips earn no XP.', action: 'Open Settings', onPress: openSettings },
    imprecise: {
      message: 'Turn on Precise Location so trips can tell when your bus moves.',
      action: 'Open Settings',
      onPress: openSettings,
    },
  }[state];
  return <Fold><TripNotice message={message} action={action} onPress={onPress} /></Fold>;
}
