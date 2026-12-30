import { useEffect, useMemo, useState } from 'react';
import { useReducedMotion } from 'react-native-reanimated';
import { knock } from '../lib/haptics';
import { pinStepLook, pinSteps } from '../lib/pinDrop';
import { play } from '../lib/sounds';

/**
 * Drops the pin on a stop, felt as it lands, once `ready`, and again whenever `code` is another stop. Goes on top of the
 * pin's own look. wait: how much longer the first step holds, for what covers the map to clear.
 * quiet: felt only, for a pin that goes from stop to stop under the finger.
 */
export function usePinDrop(code: string | null, ready: boolean, wait = 0, quiet = false) {
  const steps = pinSteps(useReducedMotion());
  const [at, setAt] = useState({ code, step: 0 });
  // Back at the top as soon as the stop changes, so the pin is never seen on the new one before it falls.
  if (at.code !== code) setAt({ code, step: 0 });
  const step = at.code === code ? at.step : 0;
  const { next } = steps[step];
  const lands = steps[step + 1]?.lands;
  useEffect(() => {
    if (code === null || !ready || next === 0) return;
    const id = setTimeout(() => {
      if (lands) {
        knock();
        if (!quiet) play('pin');
      }
      setAt({ code, step: step + 1 });
    }, step === 0 ? next + wait : next);
    return () => clearTimeout(id);
  }, [code, ready, step, next, lands, wait, quiet]);
  return useMemo(() => pinStepLook(steps[step]), [steps, step]);
}
