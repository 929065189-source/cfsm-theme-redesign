import { LAND } from "./land.js";

export const UNITS = 720;
// Outline rings in map units.
export function rings(text = LAND) {
  return text.split("/").map((r) => {
    const n = r.match(/-?\d+/g).map(Number),
      points = [];
    let x = 0,
      y = 0;
    for (let i = 0; i < n.length; i += 2)
      points.push([(x += n[i]) / 10, (y += n[i + 1]) / 10]);
    return points;
  });
}
// The land, and its coast without the cuts at the map edge and the date line.
const SEAMS = [0, 420, UNITS];
export function outline(Path = Path2D) {
  const land = new Path(),
    coast = new Path();
  for (const points of rings()) {
    points.forEach(([x, y], i) => land[i ? "lineTo" : "moveTo"](x, y));
    land.closePath();
    let pen = false;
    points.forEach((p, i) => {
      const q = points[(i + 1) % points.length];
      if (SEAMS.some((s) => Math.abs(p[0] - s) < 0.11 && Math.abs(q[0] - s) < 0.11)) {
        pen = false;
        return;
      }
      if (!pen) coast.moveTo(...p);
      coast.lineTo(...q);
      pen = true;
    });
  }
  return { land, coast };
}

// Where the sun stands overhead. Good to about a degree, which is less than a dot.
export function sun(time) {
  const d = new Date(time),
    day = (Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) - Date.UTC(d.getUTCFullYear(), 0, 0)) / 864e5,
    hours = d.getUTCHours() + d.getUTCMinutes() / 60;
  return {
    lat: -23.44 * Math.cos(((2 * Math.PI) / 365) * (day + 10)),
    lon: -15 * (hours - 12),
  };
}
// Daylight at a point on the map: 0 in the night, 1 by day, a slope for twilight.
export function daylight(x, y, { lat, lon }) {
  const r = Math.PI / 180,
    a = (76 - ((y - 14) / 280) * 132) * r,
    h = ((x / UNITS) * 360 - 30 - lon) * r,
    high = Math.sin(a) * Math.sin(lat * r) + Math.cos(a) * Math.cos(lat * r) * Math.cos(h),
    t = Math.min(1, Math.max(0, (high + 0.2) / 0.4));
  return t * t * (3 - 2 * t);
}
