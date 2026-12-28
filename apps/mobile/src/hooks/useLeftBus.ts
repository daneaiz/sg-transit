import { useEffect, useMemo, useState } from 'react';
import { ridePlan, type Point, type TripLeg } from '@transport/shared';
import { findLeft, hasLeft, LEFT_MS, leftAgo, stopAhead, type LeftBus } from '../lib/leftBus';
import { FOLLOW_POLL_MS, useArrivals } from './useArrivals';

export type Left = {
  /** Another bus has another one. */
  id: number;
  /** null before it is found, and after its minute. */
  at: LeftBus | null;
  leg: TripLeg;
  /** About when it gets to the end of its route, in ms since the epoch. */
  end: number;
};

type Times = {
  /** When the first bus is due, in ms since the epoch, and where it is. null when there is none, or that is not known. */
  eta: number | null;
  place: Point | null;
  /** When these times came in. undefined when there are none to go by. */
  at: number | undefined;
};

/**
 * The bus that last left a stop, for a minute after it did. turn: goes up each time one leaves, as the next becomes the bus to come.
 * Without a service it does nothing.
 */
export function useLeftBus(stop: string, service: string | undefined, destination: string | undefined, { eta, place, at }: Times) {
  const leg = useMemo(() => (service === undefined ? null : ridePlan(service, stop, destination)?.legs[0] ?? null), [service, stop, destination]);
  const [seen, setSeen] = useState<{ eta: number | null } | null>(null);
  const [turn, setTurn] = useState(0);
  const [left, setLeft] = useState<{ id: number; since: number } | null>(null);
  const [over, setOver] = useState(true);
  /** Whether one had left just before the map opened has been looked into. */
  const [looked, setLooked] = useState(false);

  if (at !== undefined && (seen === null || seen.eta !== eta)) {
    setSeen({ eta });
    if (seen && hasLeft(seen.eta, eta, at)) {
      setTurn(turn + 1);
      // One still on show gives way to it, rather than vanishing.
      setLeft({ id: left && !over ? left.id : at, since: at });
      setOver(false);
      setLooked(true);
    }
  }

  const ahead = useArrivals(leg && (!over || !looked) ? stopAhead(leg) : undefined, FOLLOW_POLL_MS);
  const buses = useMemo(
    () => ahead.data?.services.filter((s) => s.service === service && (!destination || !s.destination || s.destination === destination)).flatMap((s) => s.next),
    [ahead.data, service, destination],
  );
  if (!looked && leg && buses && at !== undefined && ahead.lastSuccess !== undefined) {
    setLooked(true);
    const ago = leftAgo(buses, leg, place);
    if (ago !== null) {
      setLeft({ id: ahead.lastSuccess, since: ahead.lastSuccess - ago });
      setOver(false);
    }
  }

  const since = left?.since;
  useEffect(() => {
    if (since === undefined) return;
    const id = setTimeout(() => setOver(true), Math.max(since + LEFT_MS - Date.now(), 0));
    return () => clearTimeout(id);
  }, [since]);

  const found = useMemo(
    () => (over || !leg || !buses || since === undefined || ahead.lastSuccess === undefined ? null : findLeft(buses, leg, place, ahead.lastSuccess - since)),
    [over, leg, buses, since, ahead.lastSuccess, place],
  );
  return { turn, left: left && leg ? { id: left.id, at: found, leg, end: left.since + leg.minutes * 60_000 } satisfies Left : null };
}
