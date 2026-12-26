import { useEffect, useState } from 'react';

/** Outdoors the phone is mostly sure of itself before this. */
const PATIENCE_MS = 10_000;

/** What to say about a position: nothing, that a closer one is on its way, or that it is still rough after a while. */
export function useRough(rough: boolean): 'sure' | 'finding' | 'rough' {
  const [late, setLate] = useState(false);
  useEffect(() => {
    if (!rough) return setLate(false);
    const id = setTimeout(() => setLate(true), PATIENCE_MS);
    return () => clearTimeout(id);
  }, [rough]);
  return !rough ? 'sure' : late ? 'rough' : 'finding';
}
