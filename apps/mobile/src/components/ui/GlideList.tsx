import { useState, type ReactNode } from 'react';
import { firstRows, nextRows } from '../../lib/glideRows';
import { Fold } from './Fold';

/** A list whose rows make room as they come and close up as they go. A key given in another place counts as a new row. */
export function GlideList<T extends { key: string }>({ items, render }: { items: T[]; render(item: T): ReactNode }) {
  const [rows, setRows] = useState(() => firstRows(items));
  const [from, setFrom] = useState(items);
  if (items !== from) {
    setFrom(items);
    setRows(nextRows(rows, items));
  }
  return rows.map((r) => <Fold key={r.key} already={r.first}>{r.on ? render(r.item) : null}</Fold>);
}
