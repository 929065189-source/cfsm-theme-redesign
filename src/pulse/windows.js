import { keys, stamp, numeric, lossGrade, pingGrade } from "./metrics.js";

const HOUR = 3600000;
const fields = ["ping", "loss"];
const columns = fields.flatMap((f) => keys.map((k) => `${f}_${k}`));
export const windows = [6, 48];

// Overview points have separate clocks. Never pair them by array index or
// manufacture a link reading from a CPU-only WebSocket update.
export function overviewRows(server, end) {
  const raw = [];
  for (const field of fields) {
    for (const p of Array.isArray(server[field]) ? server[field] : []) {
      const row = { timestamp: p.ts };
      for (const k of keys)
        if (Object.hasOwn(p, k)) row[`${field}_${k}`] = p[k];
      raw.push(row);
    }
  }
  return linkRows(raw, 48, end);
}

// Bound the local rolling history to one observation per three-minute slot.
// Keep the latest actual timestamp, with no synthetic samples in missing slots.
export function mergeWindow(older, incoming, end) {
  const slots = new Map();
  for (const row of linkRows([...older, ...incoming], 48, end)) {
    const slot = Math.floor(row.timestamp / 180000);
    if (!slots.has(slot)) slots.set(slot, new Map());
    const latest = slots.get(slot);
    for (const col of Object.keys(row)) {
      if (col !== "timestamp")
        latest.set(col, { timestamp: row.timestamp, [col]: row[col] });
    }
  }
  return linkRows(
    [...slots.values()].flatMap((slot) => [...slot.values()]),
    48,
    end,
  );
}
// Keep only the link readings. A refresh replaces the overlapping interval,
// because successive server queries can use different sampling boundaries.
export function linkRows(raw, hours, end) {
  const byTime = new Map();
  for (const r of raw) {
    const t = stamp(r.timestamp);
    if (!numeric(t) || t < end - hours * HOUR || t > end) continue;
    const row = byTime.get(t) || { timestamp: t };
    for (const col of columns) {
      const v = r[col];
      if (
        v === null ||
        (numeric(v) && v >= 0 && (col.startsWith("ping") || v <= 100))
      )
        row[col] = v;
    }
    if (Object.keys(row).length > 1) byTime.set(t, row);
  }
  return [...byTime.values()].sort((a, b) => a.timestamp - b.timestamp);
}
export function rollHistory(previous, recent, end) {
  const cut = Math.min(end - 6 * HOUR, (recent[0]?.timestamp ?? end) - 90000);
  return linkRows(
    [...previous.filter((r) => r.timestamp < cut), ...recent],
    48,
    end,
  );
}
export function summarize(rows, hours, end, axis) {
  const start = axis?.first ?? end - hours * HOUR;
  const slots = axis?.slots ?? 24;
  const span = axis ? (end - start) / (slots - 1) : (hours * HOUR) / slots;
  const index = axis ? Math.round : Math.floor;
  const result = { ping: {}, loss: {}, hours, start, end, rows };
  for (const field of fields)
    for (const k of keys) {
      const col = `${field}_${k}`;
      let count = 0,
        sum = 0,
        timeouts = 0;
      const bins = Array.from({ length: slots }, (_, i) => ({
        ts: start + i * span,
        n: 0,
        total: 0,
        timeout: 0,
      }));
      for (const row of rows) {
        const v = row[col];
        if (
          row.timestamp < start ||
          row.timestamp > end ||
          (v !== null && !numeric(v))
        )
          continue;
        const bin =
          bins[Math.min(slots - 1, index((row.timestamp - start) / span))];
        if (v === null) {
          timeouts++;
          bin.timeout++;
          continue;
        }
        count++;
        sum += v;
        bin.n++;
        bin.total += v;
      }
      if (!count && !timeouts) continue;
      const samples = bins.map((b) => {
        const v = b.n ? b.total / b.n : b.timeout ? null : undefined;
        const level = field === "ping" ? pingGrade(v) : lossGrade(v);
        return { ts: b.ts, v, level, timeout: b.timeout, n: b.n };
      });
      result[field][k] = {
        count,
        timeouts,
        mean: count ? sum / count : null,
        samples,
        coverage: samples.filter((b) => b.n || b.timeout).length,
      };
    }
  return result;
}
// Zoom the mini charts to the observed interval. Keep the original summary
// for coverage, and use one time axis for all carriers of this metric.
export function traceWindow(summary, field) {
  const original = summary?.[field] || {};
  if (!summary?.rows?.length) return original;
  const cols = Object.keys(original).map((key) => `${field}_${key}`);
  const times = summary.rows
    .filter((r) => r.timestamp >= summary.start && r.timestamp <= summary.end &&
      cols.some((c) => numeric(r[c]) || r[c] === null))
    .map((r) => r.timestamp);
  if (!times.length) return original;
  const first = times[0], last = times.at(-1);
  const bin = (summary.end - summary.start) / 24;
  if (first < summary.start + bin && last >= summary.end - bin) return original;
  if (times.length === 1) {
    return Object.fromEntries(Object.entries(original).map(([key, line]) => [
      key, { samples: line.samples.filter((b) => b.n || b.timeout).map((b) => ({ ...b, ts: first })) },
    ]));
  }
  const gaps = times.slice(1).map((t, i) => t - times[i]).sort((a, b) => a - b);
  const step = Math.min(bin, gaps[Math.floor((gaps.length - 1) / 2)]);
  const slots = Math.min(24, Math.max(2, Math.round((last - first) / step) + 1));
  // Center the outer cells on the first and last real readings, even with jitter.
  return summarize(summary.rows, summary.hours, last, { first, slots })[field];
}
export function chartRows(summary) {
  if (!summary?.rows?.length) return [];
  const { rows, start, end } = summary;
  const distances = rows
    .slice(1)
    .map((r, i) => r.timestamp - rows[i].timestamp)
    .sort((a, b) => a - b);
  const gap = Math.min(
    1800000,
    (distances[Math.floor(distances.length / 2)] || 180000) * 3,
  );
  const output = [];
  if (rows[0].timestamp > start) output.push({ timestamp: start });
  for (const r of rows) {
    const prev = output.at(-1);
    if (prev && r.timestamp - prev.timestamp > gap)
      output.push({ timestamp: (prev.timestamp + r.timestamp) / 2 });
    output.push(r);
  }
  if (end > rows.at(-1).timestamp) output.push({ timestamp: end });
  return output;
}
