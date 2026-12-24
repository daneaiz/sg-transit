// Barlow's capitals and digits sit 5% of the type size below the middle of their line, which shows in buttons,
// number plates and badges. This writes copies whose line is centred on them: the letters are untouched, only the
// space above and below each line is shared out differently. Run from the repo root: node scripts/centre-fonts.mjs
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const FONTS = [
  'barlow/400Regular/Barlow_400Regular', 'barlow/500Medium/Barlow_500Medium', 'barlow/600SemiBold/Barlow_600SemiBold',
  'barlow/700Bold/Barlow_700Bold', 'barlow-semi-condensed/700Bold/BarlowSemiCondensed_700Bold',
];
const OUT = 'apps/mobile/assets/fonts';

/** The sum of a table's 32-bit words, as the font format defines it. */
function checksum(bytes) {
  const padded = Buffer.concat([bytes, Buffer.alloc((4 - (bytes.length % 4)) % 4)]);
  let sum = 0;
  for (let i = 0; i < padded.length; i += 4) sum = (sum + padded.readUInt32BE(i)) >>> 0;
  return sum;
}

function centre(font) {
  const tables = {};
  for (let i = 0; i < font.readUInt16BE(4); i++) {
    const entry = 12 + 16 * i;
    tables[font.toString('latin1', entry, entry + 4)] = {
      entry, start: font.readUInt32BE(entry + 8), length: font.readUInt32BE(entry + 12),
    };
  }
  const { hhea, head, 'OS/2': os2 } = tables;
  const capHeight = font.readInt16BE(os2.start + 88);
  // iPhones read the first pair, and Android either.
  for (const at of [hhea.start + 4, os2.start + 68]) {
    const [up, down] = [font.readInt16BE(at), font.readInt16BE(at + 2)];
    const lift = Math.round((up + down - capHeight) / 2);
    font.writeInt16BE(up - lift, at);
    font.writeInt16BE(down - lift, at + 2);
  }
  font.writeUInt32BE(0, head.start + 8);
  for (const t of [hhea, os2, head]) {
    font.writeUInt32BE(checksum(font.subarray(t.start, t.start + t.length)), t.entry + 4);
  }
  font.writeUInt32BE((0xb1b0afba - checksum(font)) >>> 0, head.start + 8);
  return font;
}

mkdirSync(OUT, { recursive: true });
for (const path of FONTS) {
  const name = path.split('/').pop();
  writeFileSync(`${OUT}/${name}.ttf`, centre(readFileSync(`node_modules/@expo-google-fonts/${path}.ttf`)));
}
