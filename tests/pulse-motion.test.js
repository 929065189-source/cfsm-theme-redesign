import test from "node:test";
import assert from "node:assert/strict";
import { runs, spin } from "../src/pulse/motion.js";
import { daysLeft, odometer, uptimeClock } from "../src/pulse/metrics.js";

test("drums roll forward when a value rises and back when it falls", () => {
  assert.deepEqual(spin(3, 7, true), [3, 7]);
  assert.deepEqual(spin(9, 0, true), [9, 10]);
  assert.deepEqual(spin(7, 3, false), [7, 3]);
  assert.deepEqual(spin(0, 9, false), [10, 9]);
  assert.deepEqual(spin(4, 4, true), [4, 4]);
  for (let a = 0; a < 10; a++)
    for (let b = 0; b < 10; b++)
      for (const rising of [true, false]) {
        const [from, to] = spin(a, b, rising);
        assert.equal(from % 10, a);
        assert.equal(to % 10, b);
        assert.ok(from >= 0 && from < 20 && to >= 0 && to < 20);
        if (a !== b) assert.equal(to > from, rising);
      }
});

test("text splits into digit runs without changing what it says", () => {
  for (const text of ["1.02 MB/s", "超时", "—", "2天 04:48:12", "<0.01%", ""])
    assert.equal(
      runs(text)
        .map((r) => r.t)
        .join(""),
      text,
    );
  assert.deepEqual(
    runs("638.042 GB").map((r) => [r.t, r.digits, r.fraction]),
    [
      ["638", true, false],
      [".", false, false],
      ["042", true, true],
      [" GB", false, false],
    ],
  );
  assert.ok(runs("04:48:12").every((r) => !r.fraction));
});

test("the meter shows real bytes and never invents a reading", () => {
  assert.equal(odometer(638.042 * 1024 ** 3), "638.042 GB");
  assert.equal(odometer(0), "0.000 GB");
  assert.equal(odometer(12 * 1024 ** 4), "12.0000 TB");
  for (const v of [undefined, null, NaN, -1]) assert.equal(odometer(v), "—");
});

test("uptime counts in seconds and expiry counts in calendar days", () => {
  assert.equal(uptimeClock(0), "00:00:00");
  assert.equal(uptimeClock(190092000), "2天 04:48:12");
  assert.equal(uptimeClock(190092000, true), "2d 04:48:12");
  assert.equal(uptimeClock(undefined), "—");
  const now = new Date(2027, 0, 2, 23, 59).getTime();
  assert.equal(daysLeft("2027-01-02", now), 0);
  assert.equal(daysLeft("2027-01-06", now), 4);
  assert.equal(daysLeft("2026-12-31", now), -2);
  assert.equal(daysLeft("未设置", now), undefined);
});
