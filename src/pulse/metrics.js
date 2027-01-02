export const keys = [
  "ct",
  "cu",
  "cm",
  "bd",
  "node_1",
  "node_2",
  "node_3",
  "node_4",
];
export const periods = [0.167, 0.5, 1, 6, 12, 24, 48, 96, 168];
export const numeric = (v) => typeof v === "number" && Number.isFinite(v);
export const present = (v) => numeric(v) || v === null;
export const yes = (v) => v === true || String(v) === "1";
export const stamp = (t) => (Number(t) < 1e12 ? Number(t) * 1000 : Number(t));
export const clock = (t) =>
  t ? new Date(stamp(t)).toTimeString().slice(0, 8) : "—";
export function size(v, rate = false) {
  if (!numeric(v) || v < 0) return "—";
  const i = Math.max(
    0,
    Math.min(5, Math.floor(Math.log(v || 1) / Math.log(1024))),
  );
  return (
    (v / 1024 ** i).toFixed(
      i === 0 ? 0 : i < 2 || v / 1024 ** i >= 100 ? 1 : 2,
    ) +
    " " +
    ["B", "KB", "MB", "GB", "TB", "PB"][i] +
    (rate ? "/s" : "")
  );
}
// Cumulative bytes as a meter reading. Three or four decimals, so the last
// digits keep turning while traffic flows.
export function odometer(bytes) {
  if (!numeric(bytes) || bytes < 0) return "—";
  const gb = bytes / 1024 ** 3;
  return gb < 10000 ? `${gb.toFixed(3)} GB` : `${(gb / 1024).toFixed(4)} TB`;
}
export const capacity = (v) => (numeric(v) ? size(v * 1048576) : "—");
export const percent = (v) => (numeric(v) ? v.toFixed(1) + "%" : "—");
export const ratio = (a, b) =>
  numeric(a) && b > 0 ? (100 * a) / b : undefined;
export function quota(s) {
  const m = String(s.traffic_limit || "")
    .trim()
    .match(/^([\d.]+)\s*(B|KB|MB|GB|TB|PB)?$/i);
  const limit = m
    ? Number(m[1]) *
      1024 **
        ["B", "KB", "MB", "GB", "TB", "PB"].indexOf(
          (m[2] || "GB").toUpperCase(),
        )
    : 0;
  const a = s.net_rx_monthly,
    b = s.net_tx_monthly,
    mode = String(s.traffic_calc_type || "").toLowerCase();
  const used = ["in", "rx", "down", "dl"].includes(mode)
    ? a
    : ["out", "tx", "up", "ul"].includes(mode)
      ? b
      : !numeric(a) || !numeric(b)
        ? undefined
        : mode === "max"
          ? Math.max(a, b)
          : a + b;
  return {
    limit,
    used,
    pct: ratio(used, limit),
    left: limit && numeric(used) ? Math.max(0, limit - used) : undefined,
  };
}
// Display thresholds only. Packet loss and operational alerts are independent.
export function pingGrade(ms) {
  if (ms === null) return 3;
  if (!numeric(ms) || ms < 0) return -1;
  return ms < 120 ? 0 : ms < 300 ? 1 : 2;
}
const tones = [
  "var(--rtt-low)",
  "var(--rtt-mid)",
  "var(--rtt-high)",
];
const statusColor = (grade) => tones[Math.min(grade, 2)] || "var(--soft)";
export const pingColor = (ms) => statusColor(pingGrade(ms));
export const loadGrade = (v) =>
  !numeric(v) || v < 0 ? -1 : v >= 90 ? 2 : v >= 75 ? 1 : 0;
export const loadColor = (v) => tones[loadGrade(v)] || "var(--soft)";
export const lossGrade = (v) =>
  !numeric(v) || v < 0 || v > 100 ? -1 : v > 15 ? 3 : v > 5 ? 2 : v > 0 ? 1 : 0;
export const lossColor = (v) => statusColor(v === null ? 3 : lossGrade(v));
export function lossText(v) {
  if (lossGrade(v) < 0) return "—";
  if (!v) return "0%";
  if (v < 0.01) return "<0.01%";
  const rounded = Number(v.toFixed(2));
  return (lossGrade(rounded) === lossGrade(v) ? rounded : `>${rounded}`) + "%";
}
export function loadText(v) {
  if (loadGrade(v) < 0) return "—";
  const n = Number(v.toFixed(1));
  return percent(loadGrade(v) === loadGrade(n) ? n : Math.floor(v * 10) / 10);
}
export function pingText(ms) {
  if (!numeric(ms) || ms < 0) return "—";
  const n = Math.round(ms);
  return (
    (pingGrade(n) !== pingGrade(ms) ? Math.floor(ms * 10) / 10 : n) + " ms"
  );
}
export function uptimeMs(s, now) {
  const start = stamp(s.boot_time),
    end = s.online ? now : stamp(s.last_updated || s.timestamp);
  return start > 0 && numeric(end) && end >= start ? end - start : undefined;
}
export function uptimeLabel(ms, en = false) {
  if (!numeric(ms) || ms < 0) return "—";
  const m = Math.floor(ms / 60000),
    days = Math.floor(m / 1440),
    hours = Math.floor(m / 60) % 24;
  if (!m) return en ? "<1 min" : "不足 1 分钟";
  return [
    days && `${days}${en ? "d" : "天"}`,
    (days || hours) && `${hours}${en ? "h" : "时"}`,
    `${m % 60}${en ? "m" : "分"}`,
  ]
    .filter(Boolean)
    .join(en ? " " : "");
}
export function uptimeClock(ms, en = false) {
  if (!numeric(ms) || ms < 0) return "—";
  const t = Math.floor(ms / 1000),
    two = (n) => String(n).padStart(2, "0"),
    days = Math.floor(t / 86400);
  return (
    (days ? `${days}${en ? "d" : "天"} ` : "") +
    [Math.floor(t / 3600) % 24, Math.floor(t / 60) % 60, t % 60].map(two).join(":")
  );
}
// Whole calendar days until an expiry date. Undefined when it is not a date.
export function daysLeft(date, now) {
  const m = String(date || "").match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (!m) return undefined;
  const today = new Date(now).setHours(0, 0, 0, 0);
  return Math.round((new Date(+m[1], m[2] - 1, +m[3]) - today) / 86400000);
}
// The one state that colours a node's frame, worst first. `due` is kept beside
// it, because a renewal must not vanish behind a bad line.
export const DUE_DAYS = 3;
export const vitalStates = ["ok", "slow", "loss", "offline", "due"];
export function vital(s, sys, now) {
  const left = yes(sys.show_expire) ? daysLeft(s.expire_date, now) : undefined;
  const due = left <= DUE_DAYS ? left : undefined;
  const state = !s.online
    ? "offline"
    : s.lines.some((x) => x.p === null || x.l === null || x.l > 5)
      ? "loss"
      : s.lines.some((x) => x.p >= 300)
        ? "slow"
        : due !== undefined
          ? "due"
          : "ok";
  return { state, due };
}
export function dueText(days, en = false) {
  if (days < 0) return en ? "Expired" : "已过期";
  if (days === 0) return en ? "Due today" : "今天到期";
  return en ? `Due in ${days}d` : `${days} 天后到期`;
}
export function schedule(s, sys, en = false) {
  const absent = en ? "Not set" : "未设置";
  const day = Number(s.reset_day);
  return {
    expiry: yes(sys.show_expire)
      ? String(s.expire_date || "").trim() || absent
      : null,
    reset: yes(sys.show_tf)
      ? Number.isInteger(day) && day >= 1 && day <= 31
        ? en
          ? `Day ${day}`
          : `每月 ${day} 日`
        : absent
      : null,
  };
}
export function severity(p, l) {
  return p === null || l === null ? 3 : Math.max(0, lossGrade(l));
}
export function current(s, k) {
  const val = (field) =>
    Object.hasOwn(s, field + "_" + k)
      ? s[field + "_" + k]
      : s[field]?.at(-1)?.[k];
  const p = val("ping"),
    l = val("loss");
  return { p, l, k, level: severity(p, l), visible: present(p) || present(l) };
}
export function ratePoint(s, timestamp) {
  return {
    timestamp: stamp(timestamp ?? s.last_updated ?? s.timestamp),
    down: s.net_in_speed,
    up: s.net_out_speed,
    read: s.disk?.read_bps,
    write: s.disk?.write_bps,
  };
}
export function addSample(s, patch, ts) {
  const at = stamp(ts || Date.now());
  if (at < stamp(s.last_updated || 0)) return s;
  const next = { ...s, last_updated: at };
  for (const [k, v] of Object.entries(patch))
    if (
      v !== undefined &&
      !["id", "last_updated", "timestamp", "ping", "loss", "__trail"].includes(
        k,
      )
    )
      next[k] = v;
  if (
    s.__trail &&
    ["net_in_speed", "net_out_speed", "disk"].some((k) =>
      Object.hasOwn(patch, k),
    )
  ) {
    const frame = ratePoint(next, at);
    const prev = s.__trail.at(-1);
    next.__trail = [
      ...(prev?.timestamp === at
        ? s.__trail.slice(0, -1)
        : s.__trail.slice(-23)),
      frame,
    ];
  }
  for (const field of ["ping", "loss"]) {
    const arr = s[field];
    if (!arr?.length) continue;
    const diff = {};
    for (const k of keys)
      if (Object.hasOwn(patch, field + "_" + k))
        diff[k] = patch[field + "_" + k];
    if (!Object.keys(diff).length) continue;
    const tail = arr.at(-1),
      duration = 7200000 / arr.length;
    if (at - stamp(tail.ts) >= duration)
      next[field] = [...arr.slice(1), { ts: at, ...diff }];
    else next[field] = [...arr.slice(0, -1), { ...tail, ...diff }];
  }
  return next;
}
export function cells(s) {
  const byTime = (arr) => new Map((arr || []).map((r) => [stamp(r.ts), r]));
  const ping = byTime(s.ping),
    loss = byTime(s.loss);
  return [...new Set([...ping.keys(), ...loss.keys()])]
    .filter(numeric)
    .sort((a, b) => a - b)
    .map((ts) => {
      const a = ping.get(ts),
        b = loss.get(ts),
        v = keys
          .map((k) => ({ k, p: a?.[k], l: b?.[k] }))
          .filter((x) => present(x.p) || present(x.l))
          .sort(
            (x, y) =>
              severity(y.p, y.l) - severity(x.p, x.l) ||
              (y.l || 0) - (x.l || 0),
          );
      return {
        ts: a?.ts || b?.ts,
        level: v.length ? severity(v[0].p, v[0].l) : -1,
        lines: v,
      };
    });
}
// Latency and loss have independent timestamps, visibility, units and scales.
export function linkSeries(s, field) {
  const ping = field === "ping",
    key = ping ? "p" : "l";
  const rows = s.lines
    .map((line) => ({
      k: line.k,
      value: line[key],
      samples: (s[field] || []).map((r) => ({ ts: r.ts, v: r[line.k] })),
    }))
    .filter((l) => present(l.value) || l.samples.some((c) => present(c.v)));
  const high = Math.max(
    1,
    ...rows.flatMap((l) => l.samples.map((c) => c.v)).filter(numeric),
  );
  const grade = (v) =>
    ping ? pingGrade(v) : !present(v) ? -1 : severity(undefined, v);
  return rows.map((l) => ({
    ...l,
    level: grade(l.value),
    samples: l.samples.map((c) => ({
      ...c,
      level: grade(c.v),
      y: ping
        ? numeric(c.v)
          ? 19 - (16 * c.v) / high
          : 19
        : c.v === null
          ? 84
          : !numeric(c.v)
            ? 9
            : c.v === 0
              ? 18
              : Math.min(84, 28 + (56 * c.v) / high),
    })),
  }));
}
export function gpu(data) {
  try {
    const a = typeof data === "string" ? JSON.parse(data) : data;
    return Array.isArray(a)
      ? a.filter((g) => g && (g.name || g.id !== undefined))
      : [];
  } catch {
    return [];
  }
}
export const diskActive = (d) =>
  ["read_bps", "write_bps", "read_iops", "write_iops", "util", "await_ms"].some(
    (k) => d?.[k] > 0,
  );
export function isOnline(s, at) {
  const last = stamp(s.last_updated || s.timestamp);
  return last > 0 ? at - last < 300000 : yes(s.is_online);
}
export function liveSpeed(fleet, at, key) {
  const active = fleet.filter((s) => isOnline(s, at));
  if (!fleet.length || !active.every((s) => numeric(s[key]) && s[key] >= 0))
    return undefined;
  return active.reduce((n, s) => n + s[key], 0);
}
export function flagCode(code) {
  const k = String(code || "")
    .trim()
    .toUpperCase();
  return ["HK", "MO", "TW"].includes(k) ? "CN" : k === "UK" ? "GB" : k;
}
export function lastReport(s, en = false) {
  const t = stamp(s.last_updated || s.timestamp);
  if (!(t > 0)) return "—";
  return new Date(t).toLocaleString(en ? "en-GB" : "zh-CN", { hour12: false });
}
export function networkState(lines, online, level = 0) {
  const affected = lines.filter((x) => numeric(x.l) && x.l > 0 && x.l <= 100);
  const carriers = affected
    .filter((x) => ["ct", "cu", "cm"].includes(x.k))
    .map((x) => x.k);
  const timeouts = lines
    .filter((x) => x.p === null || x.l === null)
    .map((x) => x.k);
  const count = online ? carriers.length : 0;
  const mode = !online
    ? "offline"
    : count
      ? "loss" + count
      : timeouts.length
        ? "timeout"
        : affected.length
          ? "otherLoss"
          : level >= 2
            ? "load"
            : lines.some((x) => numeric(x.p) && x.p >= 300)
              ? "slow"
              : "online";
  return { count, carriers, timeouts, mode };
}
export function info(s, at, net, tf) {
  const lines = net
    ? keys.map((k) => current(s, k)).filter((x) => x.visible)
    : [];
  const ram = ratio(s.ram_used, s.ram_total),
    disk = ratio(s.disk_used, s.disk_total),
    q = tf ? quota(s) : {};
  const online = isOnline(s, at);
  const load = Math.max(0, ...[s.cpu, ram, disk, q.pct].map(loadGrade));
  const level = online
    ? Math.max(load ? load + 1 : 0, ...lines.map((x) => x.level))
    : 4;
  const p = lines.map((x) => x.p).filter((v) => numeric(v) && v >= 0);
  return {
    ...s,
    ram,
    diskPct: disk,
    q,
    online,
    level,
    signal: networkState(lines, online, level),
    lines,
    delay: p.length ? p.reduce((a, b) => a + b) / p.length : undefined,
    // No view draws this any more, so it is only built when asked for.
    get heat() {
      return net ? cells(s) : [];
    },
  };
}
