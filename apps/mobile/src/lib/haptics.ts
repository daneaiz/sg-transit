import * as Haptics from 'expo-haptics';

// Touch feedback is a nicety: a phone without it, or one that refuses, carries on.
const quietly = (work: () => Promise<void>) => {
  if (allowed) void work().catch(() => {});
};

let allowed = true;

/** Turns every pulse in the app on or off. */
export const allowHaptics = (on: boolean) => {
  allowed = on;
};

const PULSE_GAP_MS = 130;

/** One light tick, as a number counts up. */
export const tick = () => quietly(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light));

/** One strong thump, as a number lands. */
export const thump = () => quietly(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy));

/** Two quick pulses. */
export function twoPulses(): void {
  const pulse = () => quietly(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium));
  pulse();
  setTimeout(pulse, PULSE_GAP_MS);
}
