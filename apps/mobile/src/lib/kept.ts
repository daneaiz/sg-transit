/** What the light app keeps on the phone. recent: places and stops looked up of late. */
export type Kept = { stops: number; buses: number; trips: number; places: number; shortcuts: number; recent: boolean };

/** What starting over would erase, "3 stops, 1 trip and 2 shortcuts". Null when there is nothing. */
export function keptText({ recent, ...counts }: Kept): string | null {
  const many: [number, string, string][] = [
    [counts.stops, 'stop', 'stops'], [counts.buses, 'bus', 'buses'], [counts.trips, 'trip', 'trips'],
    [counts.places, 'place', 'places'], [counts.shortcuts, 'shortcut', 'shortcuts'],
  ];
  const parts = many.filter(([n]) => n > 0).map(([n, one, more]) => `${n} ${n === 1 ? one : more}`);
  if (parts.length === 0) return recent ? 'recent searches' : null;
  return parts.length === 1 ? parts[0] : `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`;
}
