import { useCallback, useState } from 'react';
import type { ToastMessage } from '../components/trip/Toast';

/** A short message for <Toast>. */
export function useToast() {
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const say = useCallback((text: string, undo?: () => void) => setToast({ text, undo }), []);
  const clear = useCallback(() => setToast(null), []);
  return { toast, say, clear };
}
