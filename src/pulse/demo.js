import { addSample, ratePoint } from "./metrics.js";
const region = [
  "US",
  "HK",
  "SG",
  "US",
  "HK",
  "US",
  "SG",
  "US",
  "HK",
  "US",
  "US",
];
const names = [
  "Atlas",
  "Harbor",
  "Orchid",
  "Cedar",
  "Delta",
  "Sierra",
  "Coral",
  "Nova",
  "Kite",
  "Lumen",
  "Echo",
];
export const demoConfig = {
  site_title: "服务器监控",
  preferred_theme: "light",
  default_language: "zh",
  is_public: true,
  version: "UI Preview",
};
export const demoSys = {
  show_tf: true,
  show_three_net_details: true,
  show_price: false,
  show_expire: true,
};
const wave = (t, i) =>
  Math.max(
    0.01,
    0.45 +
      0.21 * Math.sin(t * 0.28 + i * 3) +
      0.16 * Math.cos(t * 0.61 + i) +
      0.1 * Math.sin(t * 1.39 + i * 7) +
      0.07 * Math.cos(t * 2.63 + i * 2),
  );
export function simulate(i, ts) {
  const t = ts / 1000,
    p = [154, 32, 57, 165, 38, 152, 62, 312, 43, 143, 159][i],
    w = wave(t, i),
    b = wave(t / 3, i),
    m = [4096, 8192, 2048, 4096][i % 4];
  const loss =
    i === 0
      ? 34.8
      : i === 1
        ? 9.2
        : i === 2
          ? 17.3
          : i === 3 && Math.sin(t * 0.1) > -0.3
            ? 8.2
            : 0;
  return {
    timestamp: ts,
    cpu: Math.max(
      0.1,
      (i === 4 ? 78 : 0) + w * (i === 4 ? 10 : 12 + 6 * (i % 6)),
    ),
    ram_total: m,
    ram_used: m * (0.18 + (i % 5) * 0.115 + 0.06 * b),
    net_in_speed: Math.round((1.3e6 + 2e6 * (i % 4)) * w ** 2),
    net_out_speed: Math.round(
      (0.8e6 + 2.3e6 * (i % 3)) * wave(t * 0.77, i) ** 2,
    ),
    ping_ct: Math.round((i === 2 ? 289 + 39 * b : p) + 12 * w),
    ping_cu: Math.round((i === 2 ? 321 : p) + 18 * b),
    ping_cm: i === 5 ? null : Math.round(p + 8 * w),
    loss_ct: i === 1 ? 4.3 : i === 2 ? 23 : 0,
    loss_cu: loss,
    loss_cm: i === 2 ? 10.2 : i === 5 ? null : 0,
    tcp_conn: Math.round(150 * w),
    udp_conn: Math.round(94 * b),
    processes: 100 + i * 13,
    load_avg: [w, b, b / 2].map((n) => n.toFixed(2)).join(" "),
    disk: {
      read_bps: Math.round(130418 * w),
      write_bps: Math.round(b * 140000),
      read_iops: 8,
      write_iops: 14,
      util: 2.5,
      await_ms: 1.3,
    },
  };
}
export function demoFleet(reference) {
  return region.map((r, i) => {
    const now = i === 10 ? reference - 18 * 60000 : reference;
    const ping = [],
      loss = [];
    for (let j = 0; j < 24; j++) {
      const ts = now - (23 - j) * 300000,
        v = simulate(i, ts);
      ping.push({ ts, ct: v.ping_ct, cu: v.ping_cu, cm: v.ping_cm });
      loss.push({
        ts,
        ct: j > 14 ? v.loss_ct : 0,
        cu:
          j === 23 || ([1, 2].includes(i) && j > 14)
            ? v.loss_cu
            : i === 0 && j > 16
              ? 34.8
              : i === 3 && j > 18
                ? 7.2
                : (i * 7 + j * 9) % 29 === 2
                  ? 2
                  : 0,
        cm: j > 14 ? v.loss_cm : 0,
      });
    }
    return {
      __trail: Array.from({ length: 24 }, (_, j) => {
        const v = simulate(i, now - (23 - j) * 1000);
        return ratePoint(v);
      }),
      id: "demo-" + i,
      name: names[i] + "-" + r + "-" + String(i + 1).padStart(2, "0"),
      region: r,
      server_group: "Default",
      ip_v4: i !== 8 ? "1" : "0",
      ip_v6: "1",
      os: i % 2 ? "Ubuntu 24.04" : "Debian 12",
      arch: "x86_64",
      kernel_version: "6.1.0",
      cpu_cores: [2, 4, 2, 8][i % 4],
      cpu_info: i % 2 ? "AMD EPYC 7B13" : "Intel Xeon Platinum",
      disk_used: 8200 + i * 1350,
      disk_total: 40960,
      boot_time: now - (i * 5.6 + 2.2) * 86400000,
      net_rx: (23 + 7 * i) * 2 ** 30,
      net_tx: (38 + 9 * i) * 2 ** 30,
      net_rx_monthly: (23 + 7 * i) * 2 ** 30,
      net_tx_monthly: (38 + 9 * i) * 2 ** 30,
      reset_day: [15, 1, 25, 8][i % 4],
      expire_date:
        i === 8
          ? ""
          : new Date(now + (i === 6 ? 2 : 4 + i * 9) * 86400000)
              .toISOString()
              .slice(0, 10),
      traffic_limit: 500,
      sort_order: i,
      last_updated: now,
      ping,
      loss,
      ...simulate(i, now),
    };
  });
}
export function demoHistory(id, h, now) {
  const count = h === 48 ? 960 : h === 6 ? 120 : 100;
  const index = +id.split("-")[1];
  return Array.from({ length: count }, (_, j) => {
    const ts = now - Math.round(((count - 1 - j) * h * 3600000) / count);
    const p = simulate(index, ts);
    const surge = Math.max(0, Math.sin(ts / 2400000 + index) - 0.6);
    p.ping_ct += Math.round(160 * surge);
    p.loss_cu = Math.min(100, Math.round((p.loss_cu + surge * 40) * 10) / 10);
    return p;
  });
}
export function step(s, now) {
  if (s.id === "demo-10") return s;
  const x = simulate(+s.id.split("-")[1], now),
    dt = (now - s.last_updated) / 1000;
  for (const k of ["net_rx", "net_tx", "net_rx_monthly", "net_tx_monthly"])
    x[k] = s[k] + dt * x[k.includes("rx") ? "net_in_speed" : "net_out_speed"];
  return addSample(s, x, now);
}
