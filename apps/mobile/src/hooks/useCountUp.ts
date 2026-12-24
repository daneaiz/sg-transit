import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'react-native-reanimated';
import { COUNT_MS, countAt } from '../lib/countUp';
import { thump, tick, twoPulses } from '../lib/haptics';

const TICK_MS = 90;
const BONUS_MS = 350;

/**
 * A total that counts up from 0 once, ticking in the hand and landing with a thump. `bonus` adds two pulses
 * after it, for a badge or a new level. With Reduce Motion on, the total shows at once.
 */
export function useCountUp(total: number, bonus: boolean): number {
  const still = useReducedMotion();
  const [shown, setShown] = useState(still ? total : 0);
  const done = useRef(false);

  useEffect(() => {
    if (done.current) return;
    let frame = 0;
    let later: ReturnType<typeof setTimeout> | undefined;
    const land = () => {
      done.current = true;
      setShown(total);
      if (total > 0) thump();
      if (bonus) later = setTimeout(twoPulses, BONUS_MS);
    };
    if (still || total === 0) {
      land();
      return () => clearTimeout(later);
    }
    const start = performance.now();
    let ticked = start;
    const step = () => {
      const now = performance.now();
      if (now - start >= COUNT_MS) return land();
      setShown(countAt(total, now - start));
      if (now - ticked >= TICK_MS) {
        ticked = now;
        tick();
      }
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(later);
    };
  }, [total, bonus, still]);

  return shown;
}
