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

/** One firm tap, as something small lands. */
export const knock = () => quietly(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium));

/** Two quick pulses. */
export function twoPulses(): void {
  knock();
  setTimeout(knock, PULSE_GAP_MS);
}
