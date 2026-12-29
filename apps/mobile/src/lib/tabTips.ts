export type Tab = 'quest' | 'explore' | 'saved' | 'badges' | 'me';

/** Tabs that someone new is told about, the first time they open each. Home has a word of its own: HomeTip. */
export const NEW_TABS: Tab[] = ['explore', 'saved', 'badges', 'me'];

/** What Nyala says about a tab. onMap: Explore is showing its map. held: the rider has a sticker already. Null for Home. */
export function tabTip(tab: Tab, { onMap, held }: { onMap: boolean; held: boolean }): { title: string; text: string } | null {
  switch (tab) {
    case 'quest': return null;
    case 'explore':
      return { title: 'Explore', text: `Stops near you, with live bus times. Tap the compass again to see them ${onMap ? 'in a list' : 'on a map'}.` };
    case 'saved':
      return { title: 'Saved', text: 'Your usual stops, buses, trips and places. Tap a bookmark anywhere to keep one here.' };
    case 'badges':
      return {
        title: 'Stickers',
        text: held ? 'The grey ones are still up for grabs. Tap any sticker to see how to earn it.' : 'All grey for now. Finish your first trip and one of these is yours.',
      };
    case 'me':
      return { title: 'Me', text: 'Your level, your trips, your face. Tap the face to change it. Settings are behind the gear.' };
  }
}

/** Where Nyala sits, above the middle of a tab, and where his bubble starts, kept on the screen. */
export function tipPlace(index: number, count: number, width: number, bubble: number, edge = 16): { middle: number; left: number } {
  const middle = (width / count) * (index + 0.5);
  return { middle, left: Math.max(edge, Math.min(width - edge - bubble, middle - bubble / 2)) };
}
