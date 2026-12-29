import type { Collection } from '@transport/shared';
import ride from './welcomeRide.json';

/** dark: the island unlit. ride: a bus lights its stops. lit: the whole island. ask: why the app needs the phone's location. */
export type WelcomeStep = 'dark' | 'ride' | 'lit' | 'ask';

/** Only for someone new: not seen before, and nothing collected yet. */
export const needsWelcome = (welcomed: boolean, c: Pick<Collection, 'points' | 'seen' | 'trips'>): boolean =>
  !welcomed && c.points === 0 && c.seen.length === 0 && c.trips.length === 0;

/** The pictures of the story are drawn for this much room, and scaled to what a phone has. */
export const ART = { width: 390, height: 541 };

/** From one stop lit to the next. The bells in scripts/lib/bells.mjs keep the same time. */
export const STOP_MS = 430;

export type Seg = { x: number; y: number; length: number; /** In radians. */ turn: number; /** Where along the ride, from 0 to 1. */ from: number; to: number };

/** The ride's line as straight pieces, each knowing its share of the way. */
export function pieces(line: number[][]): Seg[] {
  const lengths = line.slice(1).map(([x, y], i) => Math.hypot(x - line[i][0], y - line[i][1]));
  const total = lengths.reduce((a, b) => a + b, 0);
  let gone = 0;
  return lengths.map((length, i) => {
    const [x, y] = line[i];
    const from = gone / total;
    gone += length;
    return { x, y, length, turn: Math.atan2(line[i + 1][1] - y, line[i + 1][0] - x), from, to: gone / total };
  });
}

export const RIDE = {
  line: ride.line,
  pieces: pieces(ride.line),
  stops: ride.stops.map(([x, y, at]) => ({ x, y, at })),
};

/** How large the pictures are drawn, and the island, which only has to clear Nyala and the clock. */
export function artScale(width: number, height: number, top: number): { art: number; island: number } {
  const fit = (room: number, need: number) => Math.max(0.5, Math.min(width / ART.width, room / need));
  return { art: fit(height, ART.height), island: fit(height - top - 110, 300) };
}
