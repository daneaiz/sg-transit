import { router } from 'expo-router';
import { useEffect } from 'react';
import type { BusAlertData } from '@transport/shared';
import { alertDone } from '../hooks/useBusAlert';
import { canAlert, notifications } from '../lib/phoneAlerts';

/** Opens the bus an alert is about when the rider taps it, and shows alerts that come while the app is open. */
export const AlertTaps = canAlert ? Taps : () => null;

function read(data: unknown): BusAlertData | null {
  const { kind, stop, service, destination } = (data ?? {}) as Partial<BusAlertData>;
  return kind && typeof stop === 'string' && typeof service === 'string' ? { kind, stop, service, destination } : null;
}

function came(data: unknown): BusAlertData | null {
  const about = read(data);
  if (about?.kind === 'soon') void alertDone({ stop: about.stop, service: about.service, to: about.destination });
  return about;
}

function Taps() {
  const { useLastNotificationResponse, clearLastNotificationResponse } = notifications();
  const tapped = useLastNotificationResponse();
  useEffect(() => {
    if (!tapped) return;
    clearLastNotificationResponse();
    const about = came(tapped.notification.request.content.data);
    if (!about) return;
    router.navigate({
      pathname: '/ride/[stop]/[service]',
      params: { stop: about.stop, service: about.service, ...(about.destination && { to: about.destination }) },
    });
  }, [tapped, clearLastNotificationResponse]);

  useEffect(() => {
    const { addNotificationReceivedListener, setNotificationHandler } = notifications();
    setNotificationHandler({
      handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
    });
    const sub = addNotificationReceivedListener((n) => void came(n.request.content.data));
    return () => sub.remove();
  }, []);
  return null;
}
