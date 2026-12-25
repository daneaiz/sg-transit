type Listener = () => void;
const listeners = new Set<Listener>();

/** Opens a sticker pack on Home again, from another screen. */
export const replayPack = () => listeners.forEach((l) => l());

/** For Home, which shows the pack. Returns how to stop listening. */
export function onReplayPack(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
