import { useEffect, useRef, useState } from 'react';

/** How long it takes to come about two thirds of the way. */
const LAG_MS = 90;

/** Follows a number that keeps changing, without jumping. near: how close counts as there. unseen: not on show, so it may go there at once. */
export function useChase(to: number, near: number, unseen = false): number {
  const [at, setAt] = useState(to);
  const last = useRef(to);
  const wasUnseen = useRef(unseen);
  useEffect(() => {
    const jump = wasUnseen.current;
    wasUnseen.current = unseen;
    if (last.current === to) return;
    let before = performance.now();
    let frame = requestAnimationFrame(function step() {
      const now = performance.now();
      const next = to + (last.current - to) * Math.exp((before - now) / LAG_MS);
      before = now;
      last.current = jump || Math.abs(next - to) <= near ? to : next;
      setAt(last.current);
      if (last.current !== to) frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [to, near, unseen]);
  return at;
}
