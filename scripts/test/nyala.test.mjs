import { inflateSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { LAYERS, png } from "../lib/nyala.mjs";

describe("Nyala", () => {
  it.each(Object.entries(LAYERS))("%s is 25 by 21 pixels, in colours it has", (_, { rows, colours }) => {
    expect(rows).toHaveLength(21);
    for (const row of rows) {
      expect(row).toHaveLength(25);
      for (const c of row) expect(c === "." || c in colours).toBe(true);
    }
  });

  it("writes a PNG with each pixel made big and no background", () => {
    const file = png({ rows: [".K"], colours: { K: "#152238" } }, 2);
    expect(file.toString("latin1", 1, 4)).toBe("PNG");
    expect([file.readUInt32BE(16), file.readUInt32BE(20)]).toEqual([4, 2]);
    const line = [0, 0, 0, 0, 0, 0, 0, 0, 0, 21, 34, 56, 255, 21, 34, 56, 255];
    expect([...inflateSync(file.subarray(41, 41 + file.readUInt32BE(33)))]).toEqual([...line, ...line]);
  });
});
