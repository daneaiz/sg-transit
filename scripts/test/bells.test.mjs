import { describe, expect, it } from "vitest";
import { RATE, SOUNDS, render, wav } from "../lib/bells.mjs";

const peak = (s) => s.reduce((most, v) => Math.max(most, Math.abs(v)), 0);

describe("bells", () => {
  it.each(Object.keys(SOUNDS))("%s can be heard, is never distorted, and ends in silence", (name) => {
    const s = render(name);
    expect(peak(s)).toBeGreaterThan(0.05);
    expect(peak(s)).toBeLessThan(0.95);
    expect(peak(s.slice(-Math.round(RATE * 0.01)))).toBeLessThan(0.001);
  });

  it("keeps taps short and quieter than rewards", () => {
    for (const name of ["tap", "tab"]) {
      expect(render(name).length / RATE).toBeLessThan(0.2);
      expect(peak(render(name))).toBeLessThan(peak(render("sticker")));
    }
  });

  it("writes a WAV of the right size", () => {
    const file = wav(new Float64Array([0, 1, -1]));
    expect(file.toString("latin1", 0, 4)).toBe("RIFF");
    expect(file.readUInt32LE(40)).toBe(6);
    expect([44, 46, 48].map((at) => file.readInt16LE(at))).toEqual([0, 32767, -32767]);
  });
});
