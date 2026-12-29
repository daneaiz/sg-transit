// Nyala the cat, as SVG layers that the app puts together and moves: apps/mobile/src/components/welcome/Nyala.tsx.
// Each layer is 120 by 144, with his feet at y 138.
const FUR = "#E3BC8C", SHADE = "#D2A573", TIP = "#8A5A3C", CHEST = "#F8E9D2", SEAM = "#B98A58", NOSE = "#A9553F";
const NAVY = "#152238", YELLOW = "#FED415", RED = "#E14535";

const line = (d, colour = NAVY, width = 3) =>
  `<path d="${d}" fill="none" stroke="${colour}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
const body = (inner) => `<g transform="translate(12.76 30.36) scale(.78)">${inner}</g>`;
const head = (inner) => `<g transform="translate(2 15.5)">${inner}</g>`;

const SKULL = `<path d="M25 42L24 17C24 12 28 11 31 13.5L42 23C47 21.5 53 21.5 58 23L69 13.5C72 11 76 12 76 17L75 42C76 60 66 71 50 71C34 71 24 60 25 42Z" fill="${FUR}"/>`;
const EAR = `<path d="M58 23L69 13.5C72 11 76 12 76 17L75 44C66 43 58 36 58 23Z" fill="${SHADE}"/>`;
const EYES = [39, 60];

const round = (pupil) => EYES.map((x) =>
  `<g transform="translate(${x} 46) scale(.82)"><circle r="9.6" fill="${NAVY}"/><circle r="8" fill="${YELLOW}"/><ellipse cy="${pupil}" rx="4.3" ry="5.6" fill="${NAVY}"/><circle cx="1.8" cy="${pupil - 2.6}" r="1.9" fill="#FFFFFF"/></g>`).join("");
const whiskers = (colour) => head(line("M22 54L13 52M22 59L14 61M78 54L87 52M78 59L86 61", colour, 1.8));

export const LAYERS = {
  tail: body(line("M86 131C108 135 119 119 111 106C109 102 105 101 103 103", FUR, 14) + line("M112.5 110C111.5 104 107 100 103 103", TIP, 14)),
  front: body(`<path d="M42 66C37 88 41 112 38 132C38 136 40 138 44 138H90C94 138 96 136 96 132C100 106 87 76 64 64Z" fill="${FUR}"/><path d="M77 82C93 96 98 114 96 132C96 136 94 138 90 138H76C62 120 65 96 77 82Z" fill="${SHADE}"/><path d="M43 78C40 92 42 104 41 116C50 112 56 96 55 80Z" fill="${CHEST}"/>${line("M59 137C59 126 63 117 71 113M49 137V116", SEAM, 2.6)}`)
    + head(`${SKULL}${EAR}<path d="M46.5 55.5H52.5L49.5 59Z" fill="${NOSE}" stroke="${NOSE}" stroke-width="1.4" stroke-linejoin="round"/>${line("M42 71.5Q53 77.5 64 70", RED, 5.5)}<circle cx="52" cy="78.5" r="5" fill="${YELLOW}" stroke="${NAVY}" stroke-width="2"/>`),
  "whiskers-light": whiskers(NAVY),
  "whiskers-dark": whiskers("#FFFFFF"),
  mouth: head(line("M49.5 60Q47 64 44 61.5M49.5 60Q52 64 55 61.5", NAVY, 1.9)),
  "mouth-sad": head(line("M45 64.5Q49.5 60.5 54 64.5", NAVY, 1.9) + line("M31 36.5L41 32.5M68 36.5L58 32.5", NAVY, 2.6)),
  "eyes-up": head(round(-2.6)),
  "eyes-sad": head(round(2)),
  "eyes-happy": head(line(EYES.map((x) => `M${x - 5.5} 49Q${x} 41.3 ${x + 5.5} 49`).join(""))),
  back: `<g transform="translate(108 15.5) scale(-1 1)">${SKULL}${EAR}</g>${line("M58 46V60M50 47V55M66 47V55", SEAM, 2.8)}<path d="M52 82C38 86 30 106 30 126C30 134 34 138 42 138H74C82 138 86 134 86 126C86 106 74 84 62 80Z" fill="${FUR}"/><path d="M66 82C78 90 86 108 86 126C86 134 82 138 74 138H70C78 122 76 98 66 82Z" fill="${SHADE}"/>${line("M48.5 84.5Q58 90 67.5 84.5", RED, 5.5)}`,
  // From behind the tail is nearest to us, so it goes over the body.
  "back-tail": line("M60 129C78 137 105 135 104 119C103 111 95 110 95 116", FUR, 11) + line("M104 117.5C102.5 111 95 110 95 116", TIP, 11) + line("M57 123.5C68 129 80 130.5 88 128", SEAM, 2.4),
};
