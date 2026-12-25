import type { Collection } from '@transport/shared';
import { stickerCount } from './badges';

/** What starting over would erase, "780 XP, 8 stickers and 4 trips". Null when there is nothing. */
export function losses(c: Collection): string | null {
  const many = (n: number, one: string) => (n > 0 ? [`${n.toLocaleString('en-SG')} ${one}${n === 1 ? '' : 's'}`] : []);
  const parts = [
    ...(c.points > 0 ? [`${c.points.toLocaleString('en-SG')} XP`] : []),
    ...many(stickerCount(c).held, 'sticker'),
    ...many(c.trips.length, 'trip'),
    // A trip that ended early can leave stops behind and nothing else.
    ...(c.points === 0 ? many(c.seen.length, 'stop') : []),
  ];
  return parts.length === 0 ? null : parts.length === 1 ? parts[0] : `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`;
}
