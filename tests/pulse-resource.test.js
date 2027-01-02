import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";

// Styles here are global. A gauge part once shared the name "cell" with the
// latency chart, took its width from there and vanished from every card.
const dir = new URL("../src/pulse/", import.meta.url);
const read = (name) => readFileSync(new URL(name, dir), "utf8");
const shared = new Set(["sr"]);

test("no other stylesheet reaches the parts of a resource gauge", () => {
  const template = read("Resource.vue").match(/<template>[\s\S]*<\/template>/)[0];
  const names = new Set(
    [...template.matchAll(/\sclass="([^"]+)"/g)].flatMap((m) => m[1].split(/\s+/)),
  );
  assert.ok(names.has("resource") && names.has("light"));
  const clashes = [];
  for (const file of readdirSync(dir)) {
    if (file === "Resource.vue" || !/\.(vue|css)$/.test(file)) continue;
    const css = file.endsWith(".css")
      ? read(file)
      : (read(file).match(/<style[^>]*>([\s\S]*)<\/style>/)?.[1] ?? "");
    for (const [head] of css.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/[^{}]+(?=\{)/g))
      for (const selector of head.split(",")) {
        if (selector.includes(".resource")) continue;
        const last = selector.trim().split(/[\s>+~]+/).pop();
        for (const [, name] of last.matchAll(/\.([\w-]+)/g))
          if (names.has(name) && !shared.has(name))
            clashes.push(`${file}: ${selector.trim()}`);
      }
  }
  assert.deepEqual(clashes, []);
});