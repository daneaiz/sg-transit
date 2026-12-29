import * as Location from 'expo-location';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { facingOf, isSure, keepWatching, shortWay } from '../lib/compass';
import { useAppActive } from './useAppActive';

/**
 * Which way the phone is facing, in degrees clockwise from north, while `on` and the screen is in front. It keeps
 * counting past 360, so that following it never turns the long way round. known: whether the compass gives a direction
 * now. sure: whether that is good enough to point an arrow by. Never prompts: without permission it is not known.
 */
export function useFacing(on: boolean): { facing: number; known: boolean; sure: boolean } {
  const active = useAppActive();
  const [state, setState] = useState({ facing: 0, known: false, sure: false });
  useFocusEffect(
    useCallback(() => {
      if (!on || !active) return;
      const lost = () => setState((was) => (was.known ? { ...was, known: false, sure: false } : was));
      const stop = keepWatching(Location.watchHeadingAsync, (reading) => {
        const to = reading && facingOf(reading);
        if (reading === null || to === null) return lost();
        const sure = isSure(reading);
        setState((was) => {
          const facing = shortWay(was.facing, to);
          return was.known && was.sure === sure && facing === was.facing ? was : { facing, known: true, sure };
        });
      });
      return () => {
        stop();
        lost();
      };
    }, [on, active]),
  );
  return state;
}
