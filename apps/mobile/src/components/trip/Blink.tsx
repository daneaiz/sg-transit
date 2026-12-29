import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

const BLINK_MS = 600;

/** Fills a stop's dot, inside its edge, while on. */
export const Blink = ({ on, color, size, edge }: { on: boolean; color: string; size: number; edge: number }) => (
  <View
    style={{
      position: 'absolute', left: edge, top: edge, width: size - edge * 2, height: size - edge * 2, borderRadius: size / 2 - edge,
      backgroundColor: color, opacity: on ? 1 : 0,
    }}
  />
);

/** On and off at once, over and over, starting on. Stays on with Reduce Motion, or when not active. */
export function useBlink(active: boolean): boolean {
  const still = useReducedMotion();
  const [on, setOn] = useState(true);
  useEffect(() => {
    if (still || !active) return;
    const id = setInterval(() => setOn((was) => !was), BLINK_MS);
    return () => {
      clearInterval(id);
      setOn(true);
    };
  }, [still, active]);
  return on;
}
