import * as Location from 'expo-location';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { facingOf, shortWay } from '../lib/compass';
import { useAppActive } from './useAppActive';

/**
 * Which way the phone is facing, in degrees clockwise from north, while `on` and the screen is in front. It keeps
 * counting past 360, so that following it never turns the long way round. known: whether the compass can say now.
 * Never prompts: without permission it is not known.
 */
export function useFacing(on: boolean): { facing: number; known: boolean } {
  const active = useAppActive();
  const [state, setState] = useState({ facing: 0, known: false });
  useFocusEffect(
    useCallback(() => {
      if (!on || !active) return;
      let stopped = false;
      let subscription: Location.LocationSubscription | undefined;
      Location.watchHeadingAsync((reading) => {
        if (stopped) return;
        const to = facingOf(reading);
        setState((was) => {
          if (to === null) return was.known ? { ...was, known: false } : was;
          const facing = shortWay(was.facing, to);
          return was.known && facing === was.facing ? was : { facing, known: true };
        });
      }).then(
        (s) => {
          if (stopped) s.remove();
          else subscription = s;
        },
        () => {}, // No compass, or no permission: there is no arrow.
      );
      return () => {
        stopped = true;
        subscription?.remove();
        setState((was) => ({ ...was, known: false }));
      };
    }, [on, active]),
  );
  return state;
}
