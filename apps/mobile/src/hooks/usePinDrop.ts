import { useEffect, useMemo, useState } from 'react';
import { useReducedMotion } from 'react-native-reanimated';
import { pinStepLook, pinSteps } from '../lib/pinDrop';

/**
 * Drops the pin on a stop, once `ready`, and again whenever `code` is another stop. Goes on top of the
 * pin's own look. wait: how much longer the first step holds, for what covers the map to clear.
 */
export function usePinDrop(code: string | null, ready: boolean, wait = 0) {
  const steps = pinSteps(useReducedMotion());
  const [at, setAt] = useState({ code, step: 0 });
  // Back at the top as soon as the stop changes, so the pin is never seen on the new one before it falls.
  if (at.code !== code) setAt({ code, step: 0 });
  const step = at.code === code ? at.step : 0;
  const { next } = steps[step];
  useEffect(() => {
    if (code === null || !ready || next === 0) return;
    const id = setTimeout(() => setAt({ code, step: step + 1 }), step === 0 ? next + wait : next);
    return () => clearTimeout(id);
  }, [code, ready, step, next, wait]);
  return useMemo(() => pinStepLook(steps[step]), [steps, step]);
}
