import test from "node:test";
import assert from "node:assert/strict";
import {
  networkState,
  current,
  pingGrade,
  pingText,
  schedule,
  uptimeMs,
  uptimeLabel,
  isOnline,
  liveSpeed,
  flagCode,
  linkSeries,
  info,
  addSample,
  quota,
  percent,
  diskActive,
  gpu,
  severity,
  cells,
} from "../src/pulse/metrics.js";
import { demoFleet, step, demoHistory } from "../src/pulse/demo.js";
import {
  linkRows,
  traceWindow,
  rollHistory,
  summarize,
  chartRows,
  overviewRows,
  mergeWindow,
} from "../src/pulse/windows.js";

test("short histories fill each trace without changing coverage or inventing samples", () => {
  const end = Date.now();
  const rows = Array.from({ length: 12 }, (_, i) => ({
    timestamp: end - (11 - i) * 600000 - (i === 0 ? 103 : 0),
    ping_ct: i === 2 ? null : i, loss_ct: i,
  })).filter((_, i) => i !== 6);
  for (const hours of [6, 48]) {
    const summary = summarize(rows, hours, end);
    for (const field of ["ping", "loss"]) {
      const { samples } = traceWindow(summary, field).ct;
      assert.equal(samples.length, 12);
      assert.equal(samples[0].v, 0);
      assert.equal(samples[6].v, undefined);
      assert.equal(samples[2].timeout, field === "ping" ? 1 : 0);
      assert.equal(samples.at(-1).v, 11);
      assert.equal(samples.at(-1).ts, end);
      assert.equal(summary[field].ct.samples.length, 24);
      assert.equal(traceWindow(summarize([rows[0]], hours, end), field).ct.samples.length, 1);
      assert.deepEqual(traceWindow(summarize([], hours, end), field), {});
    }
  }
});

test("overview respects independent clocks, disabled probes and partial coverage", () => {
  const end = Math.floor(Date.now() / 180000) * 180000;
  const rows = overviewRows(
    {
      ping: [{ ts: end - 2000, ct: 120, cu: false }],
      loss: [{ ts: end - 1000, ct: 0 }],
    },
    end,
  );
  assert.deepEqual(mergeWindow([], rows, end), [
    { timestamp: end - 2000, ping_ct: 120 },
    { timestamp: end - 1000, loss_ct: 0 },
  ]);
  assert.equal(summarize(rows, 6, end).ping.ct.coverage, 1);
});
test("6h and 48h use separate means and do not count repeated snapshots twice", () => {
  const end = Date.now();
  const batch = [
    { timestamp: end - 8 * 36e5, ping_ct: 300 },
    { timestamp: end, ping_ct: 100 },
  ];
  const rows = mergeWindow(batch, batch, end);
  assert.equal(rows.length, 2);
  assert.equal(summarize(rows, 6, end).ping.ct.mean, 100);
  assert.equal(summarize(rows, 48, end).ping.ct.mean, 200);
});
import {
  loadGrade,
  loadText,
  lossColor,
  lossText,
  pingColor,
} from "../src/pulse/metrics.js";
test("loss, load and timeout have independent, unrounded grades", () => {
  assert.deepEqual([0, 74.99, 75, 89.99, 90].map(loadGrade), [0, 0, 1, 1, 2]);
  assert.deepEqual([74.99, 89.99].map(loadText), ["74.9%", "89.9%"]);
  assert.deepEqual([0, 0.002, 5.001, 15.002, 100, 101].map(lossText), [
    "0%",
    "<0.01%",
    ">5%",
    ">15%",
    "100%",
    "—",
  ]);
  const green = "var(--rtt-low)", yellow = "var(--rtt-mid)", red = "var(--rtt-high)";
  assert.deepEqual([119, 120, 299, 300, null].map(pingColor), [green, yellow, yellow, red, red]);
  assert.deepEqual([0, 0.1, 5, 5.01, 15.1, null].map(lossColor), [green, yellow, yellow, red, red, red]);
  assert.equal(lossColor(false), "var(--soft)");
  assert.equal(pingColor(undefined), "var(--soft)");
});
test("two windows use valid readings and leave gaps, disabled routes and timeouts distinct", () => {
  const end = Date.now(),
    hr = 3600000;
  const raw = [
    { timestamp: end - 48 * hr - 1, ping_ct: 500 },
    { timestamp: end - 24 * hr, ping_ct: 240, loss_ct: 10 },
    { timestamp: end - hr, ping_ct: 55, loss_ct: null, loss_cu: false },
    { timestamp: end - hr, ping_ct: 60 },
    { timestamp: end, loss_ct: 0, ping_ct: 90, ping_cm: null, loss_cm: -1 },
    { timestamp: end + 1, ping_ct: 100 },
  ];
  const [a, b] = [6, 48].map((h) => summarize(linkRows(raw, h, end), h, end));
  assert.equal(a.ping.ct.mean, 75);
  assert.equal(b.ping.ct.mean, 130);
  assert.equal(a.loss.ct.mean, 0);
  assert.equal(a.loss.ct.timeouts, 1);
  assert.equal(b.loss.ct.mean, 5);
  assert.equal(a.loss.cu, undefined);
  assert.equal(a.loss.cm, undefined);
  assert.equal(a.ping.cm.mean, null);
  assert.equal(b.ping.ct.samples[0].v, undefined);
  assert.equal(b.ping.ct.samples.length, 24);
  assert.equal(chartRows(b)[0].timestamp, end - 48 * hr);
});
test("local overlap never double counts and expires after 48h", () => {
  const end = Date.now(),
    hr = 3600000;
  const row = (h, ping_ct) => ({ timestamp: end - h * hr, ping_ct });
  const fresh = [row(6, 60), row(3, 40), row(0, 0)];
  const all = rollHistory([row(49, 999), row(18, 30), row(5, 99)], fresh, end);
  assert.deepEqual(
    all.map((r) => r.ping_ct),
    [30, 60, 40, 0],
  );
  assert.deepEqual(rollHistory(all, fresh, end), all);
  assert.equal(summarize(all, 48, end).ping.ct.coverage, 4);
});
test("demo 6h and 48h cover all bins for each online node", () => {
  const end = Date.now();
  for (const h of [6, 48])
    for (const s of demoFleet(end).slice(0, 10)) {
      const w = summarize(linkRows(demoHistory(s.id, h, end), h, end), h, end);
      for (const f of ["ping", "loss"])
        for (const k of ["ct", "cu", "cm"]) assert.equal(w[f][k].coverage, 24);
    }
});
test("missing, disabled, zero and timeout remain different", () => {
  assert.equal(current({}, "ct").visible, false);
  assert.equal(
    current({ ping_ct: false, loss_ct: false }, "ct").visible,
    false,
  );
  assert.equal(current({ ping_ct: null }, "ct").level, 3);
  assert.equal(current({ ping_ct: 0, loss_ct: 0 }, "ct").p, 0);
  assert.equal(percent(0), "0.0%");
  assert.equal(percent(null), "—");
});
test("loss thresholds do not grade latency", () =>
  assert.deepEqual(
    [0, 1, 5, 5.1, 15, 15.1, null].map((l) => severity(300, l)),
    [0, 1, 1, 2, 2, 3, 3],
  ));
test("quota in GB, direction and missing bytes", () => {
  const s = { traffic_limit: "1.0", net_rx_monthly: 100, net_tx_monthly: 300 };
  assert.equal(quota(s).left, 2 ** 30 - 400);
  for (const [mode, n] of [
    ["rx", 100],
    ["out", 300],
    ["max", 300],
  ])
    assert.equal(quota({ ...s, traffic_calc_type: mode }).used, n);
  assert.equal(quota({ traffic_limit: 1 }).left, undefined);
});
test("late partial frames cannot erase fields", () => {
  const now = Date.now(),
    s = demoFleet(now)[0];
  const x = addSample(
    s,
    { cpu: 0, ram_total: undefined, loss_ct: null },
    now + 1000,
  );
  assert.equal(x.ram_total, s.ram_total);
  assert.equal(x.cpu, 0);
  assert.equal(x.loss_ct, null);
  assert.equal(addSample(x, { cpu: 4 }, now).cpu, 0);
  assert.equal(cells(x).at(-1).level, 3);
});
test("simulated frames move while limits and visibility stay correct", () => {
  const now = Date.now(),
    s = demoFleet(now);
  assert.equal(s.length, 11);
  const v = step(s[0], now + 1000);
  assert.notEqual(v.net_rx, s[0].net_rx);
  assert.equal(info(v, now, false, false).lines.length, 0);
  assert.equal(info(v, now, true, true).level, 3);
  assert.equal(info(v, now + 301000, true, true).online, false);
});
test("independent network and disk trails stay with the originating node", () => {
  const t = Date.now(),
    [a, b] = demoFleet(t),
    old = b.__trail.at(-1);
  const r = addSample(
    a,
    { net_in_speed: 7, net_out_speed: 19, disk: { read_bps: 3, write_bps: 6 } },
    t + 1000,
  );
  assert.deepEqual(r.__trail.at(-1), {
    timestamp: t + 1000,
    down: 7,
    up: 19,
    read: 3,
    write: 6,
  });
  assert.equal(r.__trail.length, 24);
  assert.equal(b.__trail.at(-1), old);
  assert.equal(addSample(r, { cpu: 9 }, t + 2000).__trail, r.__trail);
});
test("match history by timestamp and carrier, never by position", () => {
  const t = Date.now(),
    a = {
      ping: [
        { ts: t, ct: 5 },
        { ts: t + 1000, cu: 25 },
      ],
      loss: [{ ts: t + 1000, cu: 44 }],
    };
  const points = cells(a);
  assert.equal(points[0].lines[0].l, undefined);
  assert.equal(points[1].lines[0].p, 25);
  assert.equal(points[1].lines[0].l, 44);
  assert.equal(points[1].lines[0].k, "cu");
});
test("three base lines plus five optional lines survive per node", () => {
  const t = Date.now(),
    s = demoFleet(t)[0];
  for (const k of ["bd", "node_1", "node_2", "node_3", "node_4"])
    s["ping_" + k] = 22;
  assert.equal(info(s, t, true, true).lines.length, 8);
  assert.equal(info(s, t, false, true).heat.length, 0);
});
test("latency and packet loss have isolated points, thresholds and timestamps", () => {
  const t = Date.now(),
    s = {
      lines: [
        { k: "ct", p: 155, l: 33 },
        { k: "cu", p: null, l: 0 },
        { k: "cm", p: 12, l: false },
      ],
      ping: [{ ts: t, ct: 155, cu: null, cm: 12 }],
      loss: [{ ts: t + 10, ct: 33, cu: 0, cm: false }],
    };
  const p = linkSeries(s, "ping"),
    l = linkSeries(s, "loss");
  assert.equal(p.length, 3);
  assert.equal(l.length, 2);
  assert.deepEqual(
    p.map((x) => x.level),
    [1, 3, 0],
  );
  assert.deepEqual(
    l.map((x) => x.level),
    [3, 0],
  );
  assert.equal(p[0].samples[0].ts, t);
  assert.equal(l[0].samples[0].ts, t + 10);
  assert.equal(l[0].samples[0].v, 33);
  assert.equal(p[0].samples[0].v, 155);
});
test("latency colors use raw values, including both boundaries", () => {
  assert.deepEqual(
    [0, 119, 119.92, 120, 299.99, 300, 310, null, false, undefined].map(
      pingGrade,
    ),
    [0, 0, 0, 1, 1, 2, 2, 3, -1, -1],
  );
  assert.equal(pingText(119.99), "119.9 ms");
  assert.equal(pingText(299.99), "299.9 ms");
});
test("per-host schedule honors visibility and empty data", () => {
  const config = { show_expire: true, show_tf: true };
  assert.deepEqual(
    schedule({ expire_date: "2027-03-21", reset_day: 31 }, config),
    { expiry: "2027-03-21", reset: "每月 31 日" },
  );
  assert.deepEqual(schedule({ expire_date: "", reset_day: 0 }, config), {
    expiry: "未设置",
    reset: "未设置",
  });
  assert.deepEqual(schedule({ expire_date: "2027-03-21", reset_day: 20 }, {}), {
    expiry: null,
    reset: null,
  });
});
test("freeze uptime at last report, exclude stale throughput and restore on new frame", () => {
  const now = Date.now(),
    s = {
      boot_time: String(now - 2 * 86400000),
      last_updated: now - 300000,
      net_in_speed: 919,
      online: false,
    };
  assert.equal(isOnline(s, now), false);
  assert.equal(uptimeLabel(uptimeMs(s, now)), "1天23时55分");
  const fresh = addSample(s, { net_in_speed: 5 }, now);
  assert.equal(isOnline(fresh, now), true);
  assert.equal(liveSpeed([s, fresh], now, "net_in_speed"), 5);
  assert.equal(liveSpeed([s], now, "net_in_speed"), 0);
  assert.equal(uptimeLabel(uptimeMs({ online: true }, now)), "—");
});
test("independent one, two, three carrier effects ignore custom lines and disabled values", () => {
  const lines = [
    { k: "ct", l: 0.1 },
    { k: "cu", l: 1 },
    { k: "cm", l: 33 },
  ];
  for (const n of [1, 2, 3])
    assert.equal(networkState(lines.slice(0, n), true).mode, "loss" + n);
  assert.equal(networkState([...lines, { k: "bd", l: 4 }], true).count, 3);
  assert.equal(
    networkState(
      [
        { k: "ct", l: false },
        { k: "cm", l: null },
      ],
      true,
    ).mode,
    "timeout",
  );
  assert.equal(networkState(lines, false).mode, "offline");
  assert.equal(networkState(lines, false).count, 0);
  assert.equal(networkState([{ k: "ct", p: 310, l: 0 }], true).mode, "slow");
  assert.equal(networkState([], true).mode, "online");
});
test("demo exposes all signal types and local flag mapping", () => {
  const now = Date.now();
  const list = demoFleet(now).map((s) => info(s, now, true, true));
  for (const mode of [
    "offline",
    "loss1",
    "loss2",
    "loss3",
    "timeout",
    "online",
  ])
    assert.ok(
      list.some((s) => s.signal.mode === mode),
      mode,
    );
  assert.deepEqual(["HK", "MO", "TW", "us", "sg", "UK"].map(flagCode), [
    "CN",
    "CN",
    "CN",
    "US",
    "SG",
    "GB",
  ]);
});
test("optional device data", () => {
  assert.equal(diskActive({ read_bps: 0 }), false);
  assert.equal(diskActive({ read_bps: 1 }), true);
  assert.equal(gpu('[{"id":1}]').length, 1);
  assert.equal(gpu("bad").length, 0);
});
