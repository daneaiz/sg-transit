// Makes the app's sounds, all small bells, as apps/mobile/assets/sounds/*.wav.
// Run `node scripts/build-sounds.mjs` after changing a sound in scripts/lib/bells.mjs.
import { mkdirSync, writeFileSync } from "node:fs";
import { SOUNDS, render, wav } from "./lib/bells.mjs";

const out = new URL("../apps/mobile/assets/sounds/", import.meta.url);
mkdirSync(out, { recursive: true });
for (const name of Object.keys(SOUNDS)) {
  const bytes = wav(render(name));
  writeFileSync(new URL(`${name}.wav`, out), bytes);
  console.log(name, `${Math.round(bytes.length / 1024)} KB`);
}
