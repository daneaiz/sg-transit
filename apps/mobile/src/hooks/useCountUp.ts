import { useEffect, useRef, useState } from 'react';
import { COUNT_MS, countAt } from '../lib/countUp';
import { thump, tick, twoPulses } from '../lib/haptics';
import { canPlay, play, type Sound } from '../lib/sounds';

const TICK_MS = 90;
const BONUS_MS = 350;
/** The bells of the total ring for a moment before the last sound. */
const END_MS = 450;

/**
 * A total that counts up from 0 once, ticking in the hand and landing with a thump. `bonus` adds two pulses
 * after it, for a badge or a new level. end: a sound for when it is all over.
 */
export function useCountUp(total: number, bonus: boolean, end: Sound | null): number {
  const [shown, setShown] = useState(0);
  const done = useRef(false);

  useEffect(() => {
    if (done.current) return;
    let frame = 0;
    let later: ReturnType<typeof setTimeout> | undefined;
    let last: ReturnType<typeof setTimeout> | undefined;
    let heard = false;
    const land = () => {
      done.current = true;
      setShown(total);
      if (total > 0) thump();
      if (bonus) later = setTimeout(twoPulses, BONUS_MS);
      if (end) last = setTimeout(() => play(end), total > 0 && canPlay('xp') ? END_MS : 0);
    };
    if (total === 0) {
      land();
      return () => {
        clearTimeout(later);
        clearTimeout(last);
      };
    }
    const start = performance.now();
    let ticked = start;
    const step = () => {
      const now = performance.now();
      // Not before the first number is drawn, as nothing is while the app is away.
      if (!heard) {
        heard = true;
        if (now - start < COUNT_MS) play('xp');
      }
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
      clearTimeout(last);
    };
  }, [total, bonus, end]);

  return shown;
}
