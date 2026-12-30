// Nyala, 25 by 21 pixels, in layers that lie on each other. A letter is a colour, a dot is nothing.
import { deflateSync } from "node:zlib";

/** K outline and eyes, F fur, T stripes, W muzzle and ears, P nose, R collar, Y tag, B tail tip, eyebrows and closed eyes. */
export const COLOURS = { K: "#152238", F: "#E3BC8C", T: "#C9975F", W: "#F8E9D2", P: "#E79AA6", R: "#E14535", Y: "#FED415", B: "#8A5A3C" };

/** The whiskers, H, are the colour of the outline on light ground and cream on dark. */
const WHISKERS = { light: "#152238", dark: "#F8E9D2" };

const SPRITES = {
  happy: [
    "....KKK.......KKK........",
    "...KKFKK.....KKFKK.......",
    "...KFWFKKKKKKKFWFK.......",
    "...KTFFTFFTFFTFFTK.......",
    "...KFFFFFFTFFFFFFK.......",
    "...KTTFKFFFFFKFTTK.......",
    "...KFFKFKFFFKFKFFK.......",
    "...KTTFFFWPWFFFTTK.......",
    "...KFFFFFKWKFFFFFK.......",
    "...KFFFFFFFFFFFFFK.......",
    "....KRRRRRRRRRRRK........",
    "...KFFFFFYYYFFFFFK.......",
    "..KFFFFFFFYFFFFFFFK......",
    "..KTTFFFFFFFFFFFTTK......",
    "..KTFFFFFFFFFFFFFTK......",
    "..KFFFFFFFFFFFFFFFK......",
    "..KTTFFFFFFFFFFFTTK......",
    "..KTFFKFKFFFKFKFFTKKFFFK.",
    "...KFFKFKFFFKFKFFTFFFFK..",
    "....KKKFKKKKKFKKKKKKKK...",
    "......KKK...KKK..........",
  ],
  up: [
    "....KKK.......KKK........",
    "...KKFKK.....KKFKK.......",
    "...KFWFKKKKKKKFWFK.......",
    "...KTFFTFFTFFTFFTK.......",
    "...KFFFKFFFFFKFFFK.......",
    "...KTTFKFFFFFKFTTK.......",
    "...KFFFFFWPWFFFFFK.......",
    "...KTTFFFFWFFFFTTK.......",
    "...KFFFFFFFFFFFFFK.......",
    "...KFFFFFFFFFFFFFK.......",
    "....KRRRRRRRRRRRK........",
    "...KFFFFFYYYFFFFFK.......",
    "..KFFFFFFFYFFFFFFFK......",
    "..KTTFFFFFFFFFFFTTK......",
    "..KTFFFFFFFFFFFFFTK......",
    "..KFFFFFFFFFFFFFFFK......",
    "..KTTFFFFFFFFFFFTTK......",
    "..KTFFKFKFFFKFKFFTKKFFFK.",
    "...KFFKFKFFFKFKFFTFFFFK..",
    "....KKKFKKKKKFKKKKKKKK...",
    "......KKK...KKK..........",
  ],
  sad: [
    "....KKK.......KKK........",
    "...KKFKK.....KKFKK.......",
    "...KFWFKKKKKKKFWFK.......",
    "...KTFFTFFTFFTFFTK.......",
    "...KFFFFFFTFFFFFFK.......",
    "...KTTFBFFFFFBFTTK.......",
    "...KFFBFFFFFFFBFFK.......",
    "...KTFFKFWPWFKFFTK.......",
    "...KFFFFFFKFFFFFFK.......",
    "...KFFFFFKFKFFFFFK.......",
    "....KRRRRRRRRRRRK........",
    "...KFFFFFYYYFFFFFK.......",
    "..KFFFFFFFYFFFFFFFK......",
    "..KTTFFFFFFFFFFFTTK......",
    "..KTFFFFFFFFFFFFFTK......",
    "..KFFFFFFFFFFFFFFFK......",
    "..KTTFFFFFFFFFFFTTK......",
    "..KTFFKFKFFFKFKFFTKKFFFK.",
    "...KFFKFKFFFKFKFFTFFFFK..",
    "....KKKFKKKKKFKKKKKKKK...",
    "......KKK...KKK..........",
  ],
  back: [
    ".........................",
    "....KKK.......KKK........",
    "...KKFKK.....KKFKK.......",
    "...KFFFKKKKKKKFFFK.......",
    "...KFFFTFFTFFTFFFK.......",
    "...KFFFTFFTFFTFFFK.......",
    "...KTFFFFFTFFFFFTK.......",
    "...KFFFFFFFFFFFFFK.......",
    "...KTTFFFFFFFFFTTK.......",
    "...KFFFFFFFFFFFFFK.......",
    "...KFFFFFFFFFFFFFK.......",
    "....KRRRRRRRRRRRK........",
    "...KFFFFFFTFFFFFFK.......",
    "..KFFFFFFFTFFFFFFFK......",
    "..KTTFFFFFTFFFFFTTK......",
    "..KTFFFFFFTFFFFFFTK......",
    "..KFFFFFFFTFFFFFFFK......",
    "..KTTFFFFFTFFFFFTTK......",
    "..KTFFFFFFFFFFFFFTKKFFFK.",
    "...KFFFFFFFFFFFFFTFFFFK..",
    "....KKKKKKKKKKKKKKKKKK...",
  ],
  tail: [
    ".........................",
    ".........................",
    ".........................",
    ".........................",
    ".........................",
    ".........................",
    ".........................",
    ".........................",
    ".........................",
    ".........................",
    ".........................",
    ".........................",
    ".....................KK..",
    "....................KBBK.",
    "....................KBBK.",
    "....................KFFK.",
    "....................KFFK.",
    ".........................",
    ".........................",
    ".........................",
    ".........................",
  ],
  whiskers: [
    ".........................",
    ".........................",
    ".........................",
    ".........................",
    ".........................",
    ".........................",
    "..H...............H......",
    ".........................",
    "..H...............H......",
    ".........................",
    ".........................",
    ".........................",
    ".........................",
    ".........................",
    ".........................",
    ".........................",
    ".........................",
    ".........................",
    ".........................",
    ".........................",
    ".........................",
  ],
  "lids-up": [
    ".........................",
    ".........................",
    ".........................",
    ".........................",
    ".....FFFFFFFFFFF.........",
    ".....TBBBFFFBBBT.........",
    ".....FFFFWPWFFFF.........",
    ".....TFFFFWFFFFT.........",
    ".........................",
    ".........................",
    ".........................",
    ".........................",
    ".........................",
    ".........................",
    ".........................",
    ".........................",
    ".........................",
    ".........................",
    ".........................",
    ".........................",
    ".........................",
  ],
  "lids-sad": [
    ".........................",
    ".........................",
    ".........................",
    ".........................",
    ".....FFFFFTFFFFF.........",
    ".....TFBFFFFFBFT.........",
    ".....FBFFFFFFFBF.........",
    ".....FKKKWPWKKKF.........",
    ".........................",
    ".........................",
    ".........................",
    ".........................",
    ".........................",
    ".........................",
    ".........................",
    ".........................",
    ".........................",
    ".........................",
    ".........................",
    ".........................",
    ".........................",
  ],
};

const { whiskers, ...rest } = SPRITES;
export const LAYERS = {
  ...Object.fromEntries(Object.entries(rest).map(([name, rows]) => [name, { rows, colours: COLOURS }])),
  "whiskers-light": { rows: whiskers, colours: { H: WHISKERS.light } },
  "whiskers-dark": { rows: whiskers, colours: { H: WHISKERS.dark } },
};

const TABLE = Array.from({ length: 256 }, (_, n) => {
  for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
  return n >>> 0;
});
const crc = (bytes) => (bytes.reduce((c, b) => TABLE[(c ^ b) & 255] ^ (c >>> 8), 0xffffffff) ^ 0xffffffff) >>> 0;
function chunk(type, data) {
  const body = Buffer.concat([Buffer.from(type), data]);
  const length = Buffer.alloc(4), sum = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  sum.writeUInt32BE(crc(body));
  return Buffer.concat([length, body, sum]);
}

/** A layer as a PNG with no background, each of its pixels `big` wide. */
export function png({ rows, colours }, big) {
  const width = rows[0].length * big, height = rows.length * big;
  const lines = rows.flatMap((row) => {
    const line = [0];
    for (const c of row) {
      const hex = colours[c];
      const rgba = hex ? [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).concat(255) : [0, 0, 0, 0];
      for (let i = 0; i < big; i++) line.push(...rgba);
    }
    return Array(big).fill(Buffer.from(line));
  });
  const head = Buffer.alloc(13);
  head.writeUInt32BE(width, 0);
  head.writeUInt32BE(height, 4);
  head.set([8, 6, 0, 0, 0], 8);
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", head), chunk("IDAT", deflateSync(Buffer.concat(lines), { level: 9 })), chunk("IEND", Buffer.alloc(0)),
  ]);
}
