import AsyncStorage from '@react-native-async-storage/async-storage';
import { busToTell, distanceKm, etaLabel, type BusStop, type NextBus } from '@transport/shared';
import { useEffect, useState } from 'react';
import { api } from '../api';
import { alertKey, isBusAlert, isOver, keptUp, walkTo, WALKABLE_KM, type BusAlert } from '../lib/busAlerts';
import { footpath } from '../lib/footpath';
import { createListStore } from '../lib/listStore';
import { mayAlert, phoneAddress } from '../lib/phoneAlerts';
import { useAppActive } from './useAppActive';
import { useDeviceLocation } from './useDeviceLocation';
import { useSavedList } from './useSaved';

const alerts = createListStore(AsyncStorage, 'bus-alerts', isBusAlert);

const without = (key: string) => alerts.update((l) => (l.some((a) => alertKey(a) === key) ? l.filter((a) => alertKey(a) !== key) : l));

/** The rider has been told, so nothing is left to stop. */
export const alertDone = (b: Pick<BusAlert, 'stop' | 'service' | 'to'>) => without(alertKey(b));

/** How long the walk to the stop is, in minutes: roughly at first, then along the footpaths. */
function useWalkTo(stop: BusStop | undefined): number {
  const { device } = useDeviceLocation();
  const [found, setFound] = useState<{ way: string; km: number } | null>(null);
  // To about 11 m, so that a small move does not look again.
  const lat = device ? Number(device.lat.toFixed(4)) : null, lng = device ? Number(device.lng.toFixed(4)) : null;
  const way = `${lat},${lng},${stop?.code}`;
  useEffect(() => {
    if (lat === null || lng === null || !stop || distanceKm({ lat, lng }, stop) > WALKABLE_KM) return;
    let gone = false;
    void footpath({ lat, lng }, stop).then((walk) => {
      if (walk && !gone) setFound({ way, km: walk.km });
    });
    return () => {
      gone = true;
    };
  }, [way]); // eslint-disable-line react-hooks/exhaustive-deps
  return walkTo(device ?? null, stop, found?.way === way ? found.km : undefined);
}

export type AlertState =
  /** Can be asked for. bus: when that one comes, "16 min", or null when there is none to tell about. */
  | { is: 'off'; bus: string | null; busy: boolean }
  | { is: 'on'; bus: string; walk: number }
  /** The rider does not let the app tell them things. */
  | { is: 'blocked' };

/** Telling the rider about the next bus of a service they can still catch. next: its buses to come. known: those are up to date. */
export function useBusAlert({ stop, code, service, to, next, known, now, say }: {
  stop: BusStop | undefined; code: string; service: string; to?: string; next: NextBus[]; known: boolean; now: number; say(text: string): void;
}) {
  const key = alertKey({ stop: code, service, to });
  const alert = useSavedList(alerts).items.find((a) => alertKey(a) === key);
  const active = useAppActive();
  const walk = useWalkTo(stop);
  const [busy, setBusy] = useState(false);
  const [blocked, setBlocked] = useState(false);

  // They may be back from the phone's settings.
  useEffect(() => {
    if (blocked && active) void mayAlert(false).then((may) => setBlocked(!may)).catch(() => {});
  }, [blocked, active]);

  // The server knows best whether it is over, but cannot always be asked.
  const id = alert?.id;
  useEffect(() => {
    if (!id || !active) return;
    void api.busAlertOn(id).then((on) => {
      if (!on) void alerts.update((l) => l.filter((a) => a.id !== id));
    }).catch(() => {});
  }, [id, active]);
  const current = alert && known ? keptUp(alert, next) : alert;
  const over = current !== undefined && isOver(current, now);
  useEffect(() => {
    if (over) void without(key);
    else if (current && current !== alert) void alerts.update((l) => l.map((a) => (a.id === current.id ? current : a)));
  }, [over, current, alert, key]);

  const bus = known ? busToTell(next, now, walk) : null;

  const ask = async () => {
    if (!bus || busy) return;
    setBusy(true);
    try {
      if (!(await mayAlert(true))) {
        setBlocked(true);
        return;
      }
      const eta = Date.parse(bus.eta);
      const made = await api.askBusAlert({ token: await phoneAddress(), stop: code, service, ...(to && { destination: to }), eta, walk });
      const kept = await alerts.update((l) => [...l.filter((a) => alertKey(a) !== key), { id: made, stop: code, service, ...(to && { to }), eta, walk }]);
      // Without it here, it could not be stopped.
      if (!kept) {
        await api.stopBusAlert(made);
        throw new Error('The phone would not keep the alert.');
      }
    } catch {
      say("Couldn't set the alert. Try again.");
    } finally {
      setBusy(false);
    }
  };

  const cancel = async () => {
    if (!alert) return;
    await without(key);
    try {
      await api.stopBusAlert(alert.id);
    } catch {
      // Still on, so it says so.
      await alerts.update((l) => [...l, alert]);
      say("Couldn't cancel the alert. Try again.");
    }
  };

  const state: AlertState = current && !over ? { is: 'on', bus: etaLabel(new Date(current.eta).toISOString(), now) ?? 'next', walk: current.walk }
    : blocked ? { is: 'blocked' } : { is: 'off', bus: bus && etaLabel(bus.eta, now), busy };
  return { state, ask: () => void ask(), cancel: () => void cancel() };
}
