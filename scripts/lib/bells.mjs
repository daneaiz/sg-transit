export const RATE = 44100;

/** Notes one after another. Notes are piano key numbers, where 60 is middle C; times are in seconds. */
const run = (notes, gap, length, loud, last = length) =>
  notes.map((note, i) => ({ note, at: i * gap, length: i === notes.length - 1 ? last : length, loud }));
const bell = (note, at, length, loud) => ({ note, at, length, loud });

/** The XP climbs for as long as the number on screen does: COUNT_MS in apps/mobile/src/lib/countUp.ts. */
const COUNT_S = 1.2;
const CLIMB = [67, 69, 71, 74, 76, 79, 81, 83, 86, 88, 91, 93];

/** Every sound: its bells, and any rush of air from one pitch (Hz) to another. */
export const SOUNDS = {
  // Rewards
  tear: { bells: [bell(79, 0.3, 0.7, 0.45), bell(84, 0.38, 0.9, 0.45)], air: { length: 0.32, from: 1800, to: 5200, loud: 0.5 } },
  sticker: { bells: [bell(79, 0, 0.7, 0.6), bell(86, 0.05, 0.7, 0.35)] },
  xp: { bells: [...run(CLIMB, COUNT_S / 13, 0.09, 0.35), bell(91, COUNT_S, 1.1, 0.6), bell(84, COUNT_S, 1.1, 0.5)] },
  level: { bells: [...run([67, 72, 76, 79], 0.15, 0.8, 0.5), bell(84, 0.62, 1.8, 0.6), bell(79, 0.62, 1.8, 0.4), bell(76, 0.62, 1.8, 0.35)] },
  quest: { bells: run([76, 79, 84], 0.11, 0.6, 0.5, 1.1) },
  // Ride
  ready: { bells: run([72, 79], 0.16, 0.7, 0.5, 1) },
  board: { bells: run([67, 72, 76], 0.13, 0.7, 0.5, 1.1) },
  next: { bells: [bell(79, 0, 0.9, 0.6), bell(75, 0.28, 0.9, 0.6), bell(72, 0.56, 1.4, 0.6)] },
  done: { bells: [...run([72, 76, 79], 0.17, 0.8, 0.5), bell(84, 0.55, 1.7, 0.6), bell(72, 0.55, 1.7, 0.4)] },
  // Taps
  tap: { bells: [bell(84, 0, 0.09, 0.3)] },
  tab: { bells: [bell(79, 0, 0.08, 0.2)] },
  save: { bells: run([79, 84], 0.08, 0.2, 0.35, 0.35) },
  drawer: { bells: [], air: { length: 0.2, from: 700, to: 1800, loud: 0.32 } },
  pin: { bells: [bell(67, 0, 0.3, 0.5), bell(74, 0.09, 0.15, 0.2)] },
};

/** What rings in a bell: how many times its note, how loud, and for how much of its length. */
const PARTIALS = [[1, 1, 1], [2, 0.45, 0.7], [3.01, 0.18, 0.4], [5.4, 0.07, 0.18]];
const LEVEL = 0.42;
const ATTACK_S = 0.004;
const QUIET = 0.0005;
/** Lets the last bell fade to nothing, as a sound cut short clicks. */
const TAIL_S = 0.05;

const hz = (note) => 440 * 2 ** ((note - 69) / 12);

function ring(out, { note, at, length, loud }) {
  for (const [times, share, lasts] of PARTIALS) {
    const peak = loud * share * LEVEL;
    const end = Math.max(0.03, length * lasts);
    const turn = (2 * Math.PI * hz(note) * times) / RATE;
    const start = Math.round(at * RATE);
    for (let i = 0; i < (end + 0.02) * RATE; i++) {
      const t = i / RATE;
      const fall = (t - ATTACK_S) / (end + 0.02 - ATTACK_S);
      out[start + i] += Math.sin(turn * i) * (t < ATTACK_S ? (peak * t) / ATTACK_S : peak * (QUIET / peak) ** fall);
    }
  }
}

/** Hiss through a filter that slides up, swelling and dying away. The same hiss every time, so the files stay the same. */
function blow(out, { length, from, to, loud }) {
  let seed = 1;
  let [x1, x2, y1, y2] = [0, 0, 0, 0];
  const n = Math.round(length * RATE);
  for (let i = 0; i < n; i++) {
    seed = (seed * 48271) % 2147483647;
    const x = (seed / 2147483647) * 2 - 1;
    const along = i / n;
    const w = (2 * Math.PI * from * (to / from) ** along) / RATE;
    const a = Math.sin(w) / 1.6;
    const y = (a * x - a * x2 + 2 * Math.cos(w) * y1 - (1 - a) * y2) / (1 + a);
    [x2, x1, y2, y1] = [x1, x, y1, y];
    out[i] += y * loud * (along < 0.25 ? along / 0.25 : (1 - along) / 0.75);
  }
}

/** One sound, as loudness from -1 to 1. */
export function render(name) {
  const { bells, air } = SOUNDS[name];
  const length = Math.max(air?.length ?? 0, ...bells.map((b) => b.at + b.length + 0.02)) + TAIL_S;
  const out = new Float64Array(Math.ceil(length * RATE));
  for (const b of bells) ring(out, b);
  if (air) blow(out, air);
  return out;
}

/** A sound as a WAV file: one channel, 16 bits. */
export function wav(sound) {
  const head = Buffer.alloc(44);
  head.write("RIFF", 0);
  head.writeUInt32LE(36 + sound.length * 2, 4);
  head.write("WAVEfmt ", 8);
  head.writeUInt32LE(16, 16);
  head.writeUInt16LE(1, 20);
  head.writeUInt16LE(1, 22);
  head.writeUInt32LE(RATE, 24);
  head.writeUInt32LE(RATE * 2, 28);
  head.writeUInt16LE(2, 32);
  head.writeUInt16LE(16, 34);
  head.write("data", 36);
  head.writeUInt32LE(sound.length * 2, 40);
  const body = Buffer.alloc(sound.length * 2);
  sound.forEach((v, i) => body.writeInt16LE(Math.round(Math.min(Math.max(v, -1), 1) * 32767), i * 2));
  return Buffer.concat([head, body]);
}
