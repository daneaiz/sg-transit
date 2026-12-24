import type { KeyValueStorage } from '../hooks/favouritesStore';

/** The pictures a rider can go by, with their names for screen readers. */
export const EMOJIS: { emoji: string; name: string }[] = [
  ['🙂', 'Smile'], ['😎', 'Sunglasses'], ['🤓', 'Glasses'], ['🥳', 'Party'], ['😴', 'Sleepy'], ['🤠', 'Cowboy hat'],
  ['🦁', 'Lion'], ['🦦', 'Otter'], ['🐱', 'Cat'], ['🐶', 'Dog'], ['🦊', 'Fox'], ['🐼', 'Panda'],
  ['🐯', 'Tiger'], ['🐵', 'Monkey'], ['🐸', 'Frog'], ['🐧', 'Penguin'], ['🦉', 'Owl'], ['🦜', 'Parrot'],
  ['🐢', 'Turtle'], ['🐙', 'Octopus'], ['🦄', 'Unicorn'], ['🐲', 'Dragon'], ['🤖', 'Robot'], ['👻', 'Ghost'],
  ['👽', 'Alien'], ['🚀', 'Rocket'], ['🌴', 'Palm tree'], ['🍜', 'Noodles'], ['🧋', 'Bubble tea'], ['⚡', 'Lightning'],
].map(([emoji, name]) => ({ emoji, name }));

/** Until the rider picks one. */
export const FIRST_EMOJI = EMOJIS[0].emoji;

const KEY = 'profile-emoji';

/** The rider's emoji, kept on the phone. */
export function createEmojiStore(storage: KeyValueStorage) {
  let emoji = FIRST_EMOJI;
  let chosen = false;
  let loading: Promise<void> | undefined;
  const listeners = new Set<() => void>();
  const set = (next: string) => {
    emoji = next;
    listeners.forEach((l) => l());
  };

  return {
    get: () => emoji,
    load(): Promise<void> {
      loading ??= storage.getItem(KEY).then(
        (saved) => {
          // One picked while this was loading stands.
          if (!chosen && EMOJIS.some((e) => e.emoji === saved)) set(saved!);
        },
        () => {
          loading = undefined; // allow retry
        },
      );
      return loading;
    },
    async choose(next: string): Promise<void> {
      chosen = true;
      set(next);
      try {
        await storage.setItem(KEY, next);
      } catch {
        // Kept until the app closes.
      }
    },
    subscribe(l: () => void) {
      listeners.add(l);
      return () => {
        listeners.delete(l);
      };
    },
  };
}
