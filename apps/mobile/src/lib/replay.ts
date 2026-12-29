type Listener = () => void;

/** Lets one screen set something off on another. */
function signal() {
  const listeners = new Set<Listener>();
  return {
    send: () => listeners.forEach((l) => l()),
    /** Returns how to stop listening. */
    on(listener: Listener): () => void {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

const pack = signal();
const welcome = signal();

/** Opens a sticker pack on Home again, from another screen. */
export const replayPack = pack.send;
/** For Home, which shows the pack. */
export const onReplayPack = pack.on;

/** Tells the welcome story on Home again, from another screen. */
export const replayWelcome = welcome.send;
/** For Home, which shows the story. */
export const onReplayWelcome = welcome.on;
