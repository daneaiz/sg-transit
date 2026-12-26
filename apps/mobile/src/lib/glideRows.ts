/** A row of a list that glides. on: false while it folds away, and after. first: there when the list was first drawn. */
export type GlideRow<T> = { key: string; item: T; on: boolean; first: boolean };

export const firstRows = <T extends { key: string }>(items: T[]): GlideRow<T>[] =>
  items.map((item) => ({ key: item.key, item, on: true, first: true }));

/** The rows for a new list of items. One that is gone stays, off, below the row it was under. */
export function nextRows<T extends { key: string }>(was: GlideRow<T>[], items: T[]): GlideRow<T>[] {
  const old = new Map(was.map((r) => [r.key, r]));
  const now = new Set(items.map((i) => i.key));
  const rows = items.map((item): GlideRow<T> => ({ key: item.key, item, on: true, first: old.get(item.key)?.first ?? false }));
  was.forEach((r, i) => {
    if (now.has(r.key)) return;
    const above = i > 0 ? rows.findIndex((x) => x.key === was[i - 1].key) : -1;
    rows.splice(above + 1, 0, { ...r, on: false });
  });
  return rows;
}
