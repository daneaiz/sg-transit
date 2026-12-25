import { useEffect, useState } from 'react';

/** Longer than this and a map shows as it is, finished or not. */
export const MAP_WAIT_MS = 2500;

/**
 * finished: the map has all it needs. ready: it has, or has had long enough, as it never finishes when the service for its
 * streets is down.
 */
export function useMapLoaded(): { ready: boolean; finished: boolean; onFinished(): void } {
  const [finished, setFinished] = useState(false);
  const [late, setLate] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setLate(true), MAP_WAIT_MS);
    return () => clearTimeout(id);
  }, []);
  return { ready: finished || late, finished, onFinished: () => setFinished(true) };
}
