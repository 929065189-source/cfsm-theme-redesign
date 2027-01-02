import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");

test("the bundled Chinese font covers every character the theme shows", () => {
  const glyphs = new Set(read("../src/pulse/fonts/glyphs.txt"));
  const files = readdirSync(new URL("../src/pulse/", import.meta.url))
    .filter((f) => /\.(vue|js)$/.test(f))
    .map((f) => "../src/pulse/" + f);
  const missing = new Set();
  for (const file of [...files, "../src/utils/worldMapData.js"])
    for (const c of read(file))
      if (c.codePointAt(0) > 0x2e7f && !glyphs.has(c)) missing.add(c);
  assert.equal(
    [...missing].join(""),
    "",
    "Run scripts/subset-font.py to add these characters",
  );
});
