import { computed, inject, onUnmounted, ref } from "vue";

// Provided by App: `still` turns every animation off (reduced motion or paused),
// `skin` changes with the colour scheme so canvases re-read their colours.
export const STILL = Symbol("still");
export const SKIN = Symbol("skin");
export const useStill = () => inject(STILL, ref(false));
export const useSkin = () => inject(SKIN, ref(""));

// One observer for every animated element. Nothing off screen is animated.
const watchers = new WeakMap();
let observer;
export function onVisible(el, callback) {
  observer ??= new IntersectionObserver(
    (entries) => {
      for (const e of entries) watchers.get(e.target)?.(e.isIntersecting);
    },
    { rootMargin: "120px" },
  );
  watchers.set(el, callback);
  observer.observe(el);
  return () => {
    watchers.delete(el);
    observer.unobserve(el);
  };
}

// One animation frame loop. It stops by itself when no task is left. On a fast
// screen it sleeps between frames: the curves need about 60 a second, and every
// extra frame costs the page a full style and layer pass even if nothing is drawn.
const tasks = new Set();
const PACE = 10;
let frame = 0,
  rest = 0,
  before = 0;
function request() {
  rest = 0;
  frame = requestAnimationFrame(loop);
}
function loop(t) {
  frame = 0;
  const dt = Math.min(64, t - before);
  before = t;
  for (const task of [...tasks]) if (task(dt) === false) tasks.delete(task);
  if (!tasks.size) return;
  const spare = PACE - (performance.now() - t);
  if (spare > 2) rest = setTimeout(request, spare);
  else request();
}
export function play(task) {
  tasks.add(task);
  if (frame || rest) return;
  before = performance.now();
  request();
}
export const halt = (task) => tasks.delete(task);

// Shared wall clock for elapsed-time readouts. Display only, never fetches.
const second = ref(Date.now());
let users = 0,
  timer;
function beat() {
  second.value = Date.now();
  timer = setTimeout(beat, 1000 - (Date.now() % 1000));
}
export function useSecond(frozen) {
  if (!users++) beat();
  onUnmounted(() => {
    if (!--users) clearTimeout(timer);
  });
  return computed(() => frozen() ?? second.value);
}

// Where a digit drum starts and stops. Positions run 0-19 over two stacked
// decades, so 9 rolls forward into 0 when the value rises and back when it falls.
export function spin(from, to, rising) {
  if (from === to) return [to, to];
  if (rising) return [from, to > from ? to : to + 10];
  return [to < from ? from : from + 10, to];
}

// "1.02 MB/s" -> digit runs and the fixed text between them. A digit run after
// a point is a fraction and lines up on the left, all others on the right.
export function runs(text) {
  const parts = String(text ?? "").match(/\d+|\D+/g) || [];
  return parts.map((t, i) => ({
    t,
    digits: /^\d/.test(t),
    fraction: /^\d/.test(t) && parts[i - 1] === "." && /\d$/.test(parts[i - 2] || ""),
  }));
}

// One light follows the pointer. Every surface within reach catches it on its
// edge, more the closer it is.
const REACH = 460;
let lightFrame = 0,
  px = 0,
  py = 0;
function shine() {
  lightFrame = 0;
  for (const el of document.querySelectorAll(".lit")) {
    const r = el.getBoundingClientRect();
    if (r.bottom < -REACH || r.top > innerHeight + REACH) continue;
    const dx = Math.max(r.left - px, 0, px - r.right),
      dy = Math.max(r.top - py, 0, py - r.bottom),
      near = Math.max(0, 1 - Math.hypot(dx, dy) / REACH);
    el.style.setProperty("--near", near.toFixed(3));
    if (!near) continue;
    el.style.setProperty("--lx", (px - r.left).toFixed(1) + "px");
    el.style.setProperty("--ly", (py - r.top).toFixed(1) + "px");
  }
}
export function followLight(e) {
  if (e.pointerType === "touch") return;
  px = e.clientX;
  py = e.clientY;
  lightFrame ||= requestAnimationFrame(shine);
}
export function dimLight() {
  for (const el of document.querySelectorAll(".lit"))
    el.style.setProperty("--near", "0");
}
