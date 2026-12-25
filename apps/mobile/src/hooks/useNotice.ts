import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useSyncExternalStore } from 'react';
import { api } from '../api';
import { noticeNow } from '../lib/notice';
import { createNoticeStore } from '../lib/noticeStore';
import { useAppActive } from './useAppActive';

const store = createNoticeStore(AsyncStorage, () => api.notices());
const POLL_MS = 60_000;

export const hideNotice = (id: string) => void store.hide(id);

/** The maintenance to tell the rider about, whether or not they have hidden its banner. null for none. */
export function useNotice(now: number) {
  const active = useAppActive();
  useEffect(() => {
    if (!active) return;
    const load = () => void store.load(Date.now());
    load();
    const id = setInterval(load, POLL_MS);
    return () => clearInterval(id);
  }, [active]);
  const { notices, hidden } = useSyncExternalStore(store.subscribe, store.get, store.get);
  const notice = noticeNow(notices, now);
  return notice && { ...notice, hidden: hidden.includes(notice.id) };
}
