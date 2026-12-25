import { Image, useColorScheme } from 'react-native';
import { STICKERS } from '../../lib/stickers';

/** A badge's sticker, or its empty outline at level 0. Says nothing to screen readers: the words beside it do. */
export function Sticker({ id, level, size }: { id: string; level: number; size: number }) {
  const mode = useColorScheme() === 'dark' ? 'dark' : 'light';
  const { empty, levels } = STICKERS[id];
  return (
    <Image
      source={level > 0 ? levels[level - 1] : empty[mode]}
      accessible={false}
      accessibilityElementsHidden
      importantForAccessibility="no"
      style={{ width: size, height: size }}
    />
  );
}
