import test from "node:test";
import assert from "node:assert/strict";
import { vital } from "../src/pulse/metrics.js";
import { rings, daylight, sun, UNITS } from "../src/pulse/world.js";

const now = Date.UTC(2027, 0, 2, 4);
const day = (n) => new Date(now + n * 864e5).toISOString().slice(0, 10);
const node = (over = {}) => ({
  online: true,
  lines: [{ p: 40, l: 0 }],
  expire_date: day(60),
  ...over,
});
const state = (over, sys = { show_expire: true }) => vital(node(over), sys, now);

test("a frame shows one state, worst first", () => {
  assert.equal(state().state, "ok");
  assert.equal(state({ lines: [{ p: 299, l: 5 }] }).state, "ok");
  assert.equal(state({ lines: [{ p: 300, l: 0 }] }).state, "slow");
  assert.equal(state({ lines: [{ p: 40, l: 5.1 }] }).state, "loss");
  assert.equal(state({ lines: [{ p: 400, l: 20 }] }).state, "loss");
  assert.equal(state({ online: false, lines: [{ p: 400, l: 20 }] }).state, "offline");
});
test("a timeout is a loss, a missing reading is not", () => {
  assert.equal(state({ lines: [{ p: null, l: 0 }] }).state, "loss");
  assert.equal(state({ lines: [{ p: undefined, l: undefined }] }).state, "ok");
  assert.equal(state({ lines: [] }).state, "ok");
});
test("renewal within three days shows, and survives a worse state", () => {
  assert.equal(state({ expire_date: day(3) }).state, "due");
  assert.equal(state({ expire_date: day(4) }).state, "ok");
  const both = state({ expire_date: day(2), lines: [{ p: 40, l: 30 }] });
  assert.equal(both.state, "loss");
  assert.equal(both.due, 2);
  assert.equal(state({ expire_date: "" }).due, undefined);
  assert.equal(state({ expire_date: day(1) }, { show_expire: false }).state, "ok");
});
test("the coast never jumps across the map", () => {
  for (const ring of rings())
    ring.forEach(([x], i) => {
      const [next] = ring[(i + 1) % ring.length];
      assert.ok(Math.abs(x - next) < 40, `${x} -> ${next}`);
      assert.ok(x >= 0 && x <= UNITS);
    });
});
test("the sun is over Greenwich at noon and the far side is dark", () => {
  const noon = sun(Date.UTC(2027, 2, 21, 12));
  assert.ok(Math.abs(noon.lat) < 1.5 && Math.abs(noon.lon) < 1);
  assert.equal(daylight(60, 175, noon), 1);
  assert.equal(daylight(420, 175, noon), 0);
});
