import { useMemo, useState } from 'react';
import { etaLabel, mergeServices, stopServices, type Point, type TripLeg } from '@transport/shared';
import { busToCatch, otherBus, rowFor } from '../lib/catchBus';
import { nextBusPlace, timesGrey } from '../lib/stopView';
import { FOLLOW_POLL_MS, useArrivals } from './useArrivals';
import { useNow } from './useNow';

/** On the walk the bus is mostly off the map, so its place is asked for less often. */
const WALK_POLL_MS = 15_000;

/** Where the bus to catch is, for a map. */
export type BusComing = {
  service: string;
  /** Its way to where the rider boards, and where they get off, to tell its direction. */
  stop: string;
  to: string;
  /** null when LTA does not say, or its times may be old. */
  at: Point | null;
  /** When it gets to the stop, in ms since the epoch, and how many minutes that is from now. */
  eta: number;
  minutes: number;
  /** Changes when this is about another bus. */
  turn: number;
};

/** The bus the rider can catch for the leg, walkMs from now: when it comes and where it is. Without a leg it does nothing. */
export function useCatchBus(leg: TripLeg | null, walkMs: number) {
  const stop = leg?.stops[0].code;
  const { data, error, lastSuccess } = useArrivals(stop, walkMs > 0 ? WALK_POLL_MS : FOLLOW_POLL_MS);
  const now = useNow();
  const row = leg && stop && data && (!data.stop || data.stop === stop) ? rowFor(mergeServices(data.services, stopServices[stop]), leg) : undefined;
  const next = row?.operating ? row.next : [];
  const [shown, setShown] = useState<{ stop: string | undefined; eta: number | null; turn: number }>({ stop, eta: null, turn: 0 });
  const bus = busToCatch(next, now, walkMs, shown.stop === stop ? shown.eta : null);
  const eta = bus && Date.parse(bus.eta);
  if (shown.stop !== stop) setShown({ stop, eta, turn: shown.turn + 1 });
  else if (eta !== null && eta !== shown.eta) {
    setShown({ stop, eta, turn: shown.eta !== null && otherBus(shown.eta, eta, next, now) ? shown.turn + 1 : shown.turn });
  }
  const old = timesGrey(now, lastSuccess, error);
  const place = row && bus && !old ? nextBusPlace({ ...row, next: [bus] }, now) : null;
  const [lat, lng] = [place?.lat, place?.lng];
  const at = useMemo(() => (lat === undefined || lng === undefined ? null : { lat, lng }), [lat, lng]);
  return {
    label: bus && etaLabel(bus.eta, now), old, loading: !data && !error,
    coming: leg && stop ? {
      service: leg.service, stop, to: leg.stops[leg.stops.length - 1].code, at, eta: place?.eta ?? 0, minutes: place?.minutes ?? 0, turn: shown.turn,
    } satisfies BusComing : null,
  };
}
