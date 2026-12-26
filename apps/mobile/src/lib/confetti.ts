/** One piece of confetti: where it starts on the card, how it is thrown, and how it looks. */
export type Piece = {
  /** Its path over the burst, one value for each of STEPS: across, and down (up is negative), in points. */
  x: number[]; y: number[];
  /** Turns in degrees by the end: flat on the screen, and tumbling. */
  spin: number; tumble: number;
  width: number; height: number; color: string;
};

/** Points in time each path is drawn through, from 0 to 1. Enough of them that the curves look smooth. */
export const STEPS = Array.from({ length: 13 }, (_, i) => i / 12);

/** Fast at first, then held back by the air. air: how soon it is. */
const thrown = (t: number, air = 5) => (1 - Math.exp(-air * t)) / (1 - Math.exp(-air));

/** Turns and looks, the same for every burst. */
function look(i: number, colors: readonly string[], random: () => number) {
  const between = (from: number, to: number) => from + (to - from) * random();
  const long = random() < 0.6;
  return {
    spin: between(-360, 360),
    tumble: between(360, 1080),
    width: long ? 7 : 9,
    height: long ? 13 : 9,
    color: colors[i % colors.length],
  };
}

/** Steps around by this share of a turn never line up, so pieces fill a circle without bunching. */
const GOLDEN = 0.618034;

/** A burst out of one point, as far on every side, that then flutters down. reach: how far the farthest pieces fly. */
export function burstAround(count: number, reach: number, colors: readonly string[], random: () => number = Math.random): Piece[] {
  const between = (from: number, to: number) => from + (to - from) * random();
  return Array.from({ length: count }, (_, i) => {
    const angle = ((i + between(-0.3, 0.3)) / count) * Math.PI * 2;
    // A ring, so that the sticker in the middle stays clear.
    const far = reach * (0.55 + 0.45 * ((i * GOLDEN) % 1));
    const fall = between(300, 520);
    const sway = between(4, 12);
    const phase = between(0, Math.PI * 2);
    return {
      x: STEPS.map((t) => far * Math.cos(angle) * thrown(t, 9) + sway * t * Math.sin(phase + t * 9)),
      y: STEPS.map((t) => far * Math.sin(angle) * thrown(t, 9) + fall * t * t),
      ...look(i, colors, random),
    };
  });
}

/** A burst thrown up and out of a card this wide, that then flutters down. random: from 0 up to 1. */
export function burst(count: number, cardWidth: number, colors: readonly string[], random: () => number = Math.random): Piece[] {
  const between = (from: number, to: number) => from + (to - from) * random();
  return Array.from({ length: count }, (_, i) => {
    // From -1 at the left edge of the card to 1 at the right, spread evenly so that no side is bare.
    const side = ((i + random()) / count) * 2 - 1;
    const start = side * cardWidth * 0.4;
    const out = side * between(10, 90) + between(-25, 25);
    const up = between(70, 170);
    const fall = between(300, 620);
    const sway = between(4, 12);
    const phase = between(0, Math.PI * 2);
    return {
      x: STEPS.map((t) => start + out * thrown(t) + sway * t * Math.sin(phase + t * 9)),
      y: STEPS.map((t) => fall * t * t - up * thrown(t)),
      ...look(i, colors, random),
    };
  });
}
