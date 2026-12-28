import { useEffect, useMemo, useState } from 'react';
import { ridePlan, type Point, type TripLeg } from '@transport/shared';
import { agoOf, findLeft, followLeft, GONE_KM, hasLeft, justLeft, LOST_MS, MOST_MS, stopAhead, type LeftBus } from '../lib/leftBus';
import { FOLLOW_POLL_MS, useArrivals } from './useArrivals';

export type Left = {
  /** Another bus has another one. */
  id: number;
  /** null before it is found, while it is lost, and once it is far enough away. */
  at: LeftBus | null;
  leg: TripLeg;
  /** About when it left, in ms since the epoch. */
  leftAt: number;
  /** About when it gets to the end of its route, in ms since the epoch. */
  end: number;
};

type Followed = {
  id: number;
  /** When it was gone from the times. */
  since: number;
  /** About when it left: LTA goes on listing a bus for a while. */
  leftAt: number;
  /** Where it was last seen, and when. null before it is found. */
  bus: LeftBus | null;
  seen: number;
  /** Whether it was in the last times that came in. */
  known: boolean;
  /** How far the one that left before it was, when that was still on the map. */
  beforeKm?: number;
};

type Times = {
  /** When the first bus is due, in ms since the epoch, and where it is. null when there is none, or that is not known. */
  eta: number | null;
  place: Point | null;
  /** When these times came in. undefined when there are none to go by. */
  at: number | undefined;
};

/**
 * The bus that last left a stop, until it is a kilometre away. turn: goes up each time one leaves, as the next becomes the bus to come.
 * Without a service it does nothing.
 */
export function useLeftBus(stop: string, service: string | undefined, destination: string | undefined, { eta, place, at }: Times) {
  const leg = useMemo(() => (service === undefined ? null : ridePlan(service, stop, destination)?.legs[0] ?? null), [service, stop, destination]);
  const [seen, setSeen] = useState<{ eta: number | null } | null>(null);
  const [turn, setTurn] = useState(0);
  const [left, setLeft] = useState<Followed | null>(null);
  const [over, setOver] = useState(true);
  /** Whether one had left just before the map opened has been looked into. */
  const [looked, setLooked] = useState(false);
  /** The times from the stop ahead that were last gone through, by when they came in. */
  const [checked, setChecked] = useState<number>();

  const ahead = useArrivals(leg && (!over || !looked) ? stopAhead(leg) : undefined, FOLLOW_POLL_MS);
  const buses = useMemo(
    () => ahead.data?.services.filter((s) => s.service === service && (!destination || !s.destination || s.destination === destination)).flatMap((s) => s.next),
    [ahead.data, service, destination],
  );
  const came = ahead.lastSuccess;
  if (at !== undefined && (seen === null || seen.eta !== eta)) {
    setSeen({ eta });
    if (seen && hasLeft(seen.eta, eta, at)) {
      setTurn(turn + 1);
      setLeft({ id: at, since: at, leftAt: Math.min(seen.eta ?? at, at), bus: null, seen: at, known: false, beforeKm: over ? undefined : left?.bus?.km });
      setOver(false);
      setLooked(true);
      setChecked(undefined);
    }
  } else if (leg && buses && at !== undefined && came !== undefined && came !== checked) {
    setChecked(came);
    if (!looked) {
      setLooked(true);
      const bus = justLeft(buses, leg, place);
      if (bus) {
        const since = came - agoOf(bus.km);
        setLeft({ id: came, since, leftAt: since, bus, seen: came, known: true });
        setOver(false);
      }
    } else if (left && !over) {
      const bus = left.bus ? followLeft(buses, leg, place, left.bus, came - left.seen) : findLeft(buses, leg, place, came - left.since, left.beforeKm);
      setLeft(bus ? { ...left, bus, seen: came, known: true } : { ...left, known: false });
      if (bus && bus.km >= GONE_KM) setOver(true);
    }
  }

  const until = left ? Math.min(left.seen + LOST_MS, left.since + MOST_MS) : undefined;
  useEffect(() => {
    if (until === undefined) return;
    const id = setTimeout(() => setOver(true), Math.max(until - Date.now(), 0));
    return () => clearTimeout(id);
  }, [until]);

  const found = left && !over && left.known ? left.bus : null;
  return { turn, left: left && leg ? { id: left.id, at: found, leg, leftAt: left.leftAt, end: left.since + leg.minutes * 60_000 } satisfies Left : null };
}
