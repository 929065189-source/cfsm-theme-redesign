<script setup>
// Any text with digits. Every digit is a drum that rolls to its next value.
// The drums are drawn with generated content, so copying, searching and screen
// readers only meet the real text.
import { onMounted, onUnmounted, ref, watch } from "vue";
import { onVisible, runs, spin, useStill } from "./motion.js";
const props = defineProps({
  text: { type: String, default: "—" },
  // Used only for the rolling direction, when the text changes its unit.
  value: Number,
  meter: Boolean,
});
const still = useStill(),
  box = ref(null);
let shape = "",
  parts = [],
  seen = false,
  arrived = false,
  behind = false,
  release;
const at = (p) => `translateY(${(-(p + 1) * 100) / 22}%)`;
const weight = () =>
  Number.isFinite(props.value) ? props.value : parseFloat(props.text);
function cell(digit) {
  // Own tag names, so page styles for <b> and <i> never reach a drum.
  const el = document.createElement("digit-drum"),
    drum = document.createElement("digit-strip");
  el.className = "drum";
  el.append(drum);
  drum.style.transform = at(digit);
  return { el, drum, digit };
}
// Read the position from the animation clock, without touching layout.
function position(c) {
  const p = c.run?.effect?.getComputedTiming().progress;
  return p == null ? c.digit : (c.from + (c.to - c.from) * p) % 10;
}
function turn(c, digit, rising, place, arrival) {
  if (c.digit === digit && !arrival) return;
  const begin = arrival ? 0 : position(c);
  c.run?.cancel();
  c.digit = digit;
  c.drum.style.transform = at(digit);
  if (still.value || !seen || document.hidden) return;
  [c.from, c.to] = spin(begin, digit, rising);
  if (arrival) c.to = digit + 10;
  if (c.from === c.to) return;
  c.run = c.drum.animate([{ transform: at(c.from) }, { transform: at(c.to) }], {
    duration: arrival ? 820 + place * 90 : 480 + place * 55,
    easing: arrival
      ? "cubic-bezier(.16,.84,.24,1)"
      : "cubic-bezier(.2,.9,.24,1)",
  });
  c.run.onfinish = () => (c.run = null);
}
function build(list) {
  parts = list.map((p) => {
    const el = document.createElement("span");
    el.className = p.digits ? (p.fraction ? "run fraction" : "run") : "fixed";
    if (!p.digits) el.dataset.t = p.t;
    const cells = p.digits ? [...p.t].map((d) => cell(+d)) : null;
    if (cells) el.append(...cells.map((c) => c.el));
    return { el, cells, t: p.t };
  });
  box.value.replaceChildren(...parts.map((p) => p.el));
}
function show(rising) {
  const list = runs(props.text),
    next = list.map((p) => (p.fraction ? "f" : p.digits ? "n" : "s")).join("");
  if (next !== shape) {
    const first = !shape;
    shape = next;
    build(list);
    if (!first && seen && !still.value)
      box.value.animate([{ opacity: 0.2 }, { opacity: 1 }], 260);
    return;
  }
  list.forEach((p, i) => {
    const part = parts[i];
    if (part.t === p.t) return;
    part.t = p.t;
    if (!p.digits) return void (part.el.dataset.t = p.t);
    const { cells, el } = part,
      size = p.t.length;
    while (cells.length > size) {
      const gone = p.fraction ? cells.pop() : cells.shift();
      gone.run?.cancel();
      gone.el.remove();
    }
    while (cells.length < size) {
      const c = cell(0);
      if (seen && !still.value)
        c.el.animate([{ opacity: 0 }, { opacity: 0, offset: 0.3 }, { opacity: 1 }], 420);
      if (p.fraction) el.append((cells.push(c), c.el));
      else el.prepend((cells.unshift(c), c.el));
    }
    cells.forEach((c, j) => turn(c, +p.t[j], rising, size - 1 - j));
  });
}
function arrive() {
  arrived = true;
  for (const p of parts)
    p.cells?.forEach((c, j) =>
      turn(c, c.digit, true, p.cells.length - 1 - j, true),
    );
}
let last;
onMounted(() => {
  last = weight();
  show(true);
  release = onVisible(box.value, (v) => {
    if (v && behind) show(true);
    seen = v;
    if (v && !arrived) arrive();
  });
});
watch(
  () => [props.text, props.value],
  () => {
    const now = weight(),
      rising = !(now < last);
    last = now;
    // Off screen only the real text is kept current. The drums catch up later.
    behind = !seen;
    if (seen) show(rising);
  },
  { flush: "post" },
);
onUnmounted(() => release?.());
</script>
<template>
  <span class="roll" :class="{ meter }"
    ><span class="sr">{{ text }}</span
    ><span ref="box" class="drums" aria-hidden="true"></span
  ></span>
</template>
<style>
/* Whole pixels per row, or resting digits sit off the baseline. */
@supports (height: round(1em, 1px)) {
  .roll.roll {
    --row: round(1.24em, 1px);
  }
  .roll.meter .drum {
    --row: round(1.5em, 1px);
  }
}
.roll {
  --row: 1.24em;
  display: inline-block;
  position: relative;
  white-space: nowrap;
  font-family: var(--figures);
  font-variant-numeric: tabular-nums lining-nums;
  line-height: var(--row);
  vertical-align: baseline;
}
.drums,
.drums .run {
  display: inline-flex;
  align-items: baseline;
}
.drums {
  user-select: none;
}
.drums .fixed::before {
  content: attr(data-t);
  white-space: pre;
}
.drum {
  display: block;
  height: var(--row);
  overflow: clip;
}
digit-strip {
  display: block;
}
digit-strip::before {
  content: "9\A 0\A 1\A 2\A 3\A 4\A 5\A 6\A 7\A 8\A 9\A 0\A 1\A 2\A 3\A 4\A 5\A 6\A 7\A 8\A 9\A 0";
  white-space: pre;
  display: block;
}
/* An electricity meter: each digit in its own window, decimals in colour. */
.meter .drum {
  --row: 1.5em;
  width: 1.02em;
  text-align: center;
  position: relative;
  line-height: var(--row);
  border-radius: 0.2em;
  margin-right: 0.11em;
  color: var(--ink);
  background: linear-gradient(#000, #33373c 44%, #2a2d31 58%, #000);
  box-shadow:
    inset 0 0 0 1px #000,
    0 0.5px 0 0.5px #ffffff1c;
}
.meter .drum::after {
  content: "";
  position: absolute;
  inset: 0;
  border-radius: inherit;
  background: linear-gradient(
    #000000e0,
    transparent 36%,
    transparent 64%,
    #000000e0
  );
}
.meter .fraction .drum {
  color: var(--recv);
}
</style>
