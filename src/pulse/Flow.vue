<script setup>
// A strip chart. The paper moves left at the pace samples arrive, and the pen
// rides the curve at the right edge. Hover, tap or arrow keys read any sample.
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from "vue";
import { ArrowDownLeft, ArrowUpRight, HardDrive } from "lucide-vue-next";
import { numeric, size, clock, stamp } from "./metrics.js";
import { halt, onVisible, play, useSkin } from "./motion.js";
import Roll from "./Roll.vue";
const props = defineProps({
  samples: Array,
  quiet: Boolean,
  en: Boolean,
  large: Boolean,
  disk: Boolean,
  // Samples across the full width. A short history starts at the right.
  span: { type: Number, default: 24 },
});
const names = computed(() =>
  props.disk
    ? props.en
      ? ["Read", "Write"]
      : ["读", "写"]
    : props.en
      ? ["Down", "Up"]
      : ["下行", "上行"],
);
const fields = computed(() => (props.disk ? ["read", "write"] : ["down", "up"]));
const graph = ref(null),
  paper = ref(null),
  labels = ref(null),
  marker = ref(null),
  cursor = ref(null),
  fixed = ref(null);
const skin = useSkin();
const final = computed(() => props.samples.length - 1);
const index = computed(() => {
  if (fixed.value !== null)
    return Math.max(
      0,
      props.samples.findIndex((p) => p.timestamp === fixed.value),
    );
  if (cursor.value === null) return final.value;
  const back = Math.round((1 - cursor.value) * (props.span - 1));
  return Math.max(0, Math.min(final.value, final.value - back));
});
const reading = computed(() => cursor.value !== null || fixed.value !== null);
const point = computed(() => props.samples[index.value] || {});

const PEN = 9; // room for the pen at the right edge
let w = 0,
  h = 0,
  ctx,
  colors = [],
  visible = false,
  shift = 0,
  pace = 1000,
  ceiling = 1,
  goal = 1,
  fed = 0,
  arrivedAt = 0,
  release,
  observer;
const peak = () =>
  Math.max(
    1,
    ...props.samples.flatMap((s) => fields.value.map((k) => s[k])).filter(numeric),
  ) * 1.08;
const y = (v) => h - 2 - ((h - 9) * v) / ceiling;
// The curve between two samples: x(t) = 1.5t(1-t) + t³, y eased by smoothstep.
function between(a, b, f) {
  let t = f;
  for (let i = 0; i < 5; i++)
    t -= (1.5 * t * (1 - t) + t ** 3 - f) / (1.5 - 3 * t + 3 * t * t);
  return a + (b - a) * t * t * (3 - 2 * t);
}
function draw() {
  if (!ctx || !w) return;
  const list = props.samples,
    n = list.length,
    edge = w - PEN,
    step = edge / Math.max(1, props.span - 1),
    x = (i) => edge - (n - 1 - i - shift) * step;
  ctx.clearRect(0, 0, w, h);
  ctx.lineCap = ctx.lineJoin = "round";
  // Ruled paper. The ticks travel with the samples.
  ctx.strokeStyle = ctx.fillStyle = colors[2];
  ctx.globalAlpha = 0.16;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = n - 1; i > n - 2 - props.span; i--) {
    if ((fed - (n - 1 - i)) % 6) continue;
    const at = Math.round(x(i)) + 0.5;
    if (at <= edge) (ctx.moveTo(at, 0), ctx.lineTo(at, h));
  }
  ctx.moveTo(0, h - 0.5);
  ctx.lineTo(w, h - 0.5);
  ctx.stroke();
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, edge, h);
  ctx.clip();
  const start = Math.max(0, Math.floor(n - 1 - shift - props.span));
  fields.value.forEach((k, j) => {
    const line = new Path2D(),
      area = new Path2D();
    let from = null,
      px,
      py;
    const close = () => {
      if (from === null) return;
      area.lineTo(px, h);
      area.lineTo(from, h);
      area.closePath();
      from = null;
    };
    for (let i = start; i < n; i++) {
      const v = list[i][k];
      if (!numeric(v)) {
        close();
        continue;
      }
      const cx = x(i),
        cy = y(v);
      if (from === null) {
        line.moveTo(cx, cy);
        area.moveTo(cx, cy);
        from = cx;
      } else {
        const mid = (px + cx) / 2;
        line.bezierCurveTo(mid, py, mid, cy, cx, cy);
        area.bezierCurveTo(mid, py, mid, cy, cx, cy);
      }
      px = cx;
      py = cy;
    }
    close();
    const fill = ctx.createLinearGradient(0, 0, 0, h);
    fill.addColorStop(0, colors[j]);
    fill.addColorStop(1, "transparent");
    ctx.fillStyle = fill;
    ctx.globalAlpha = j ? 0.13 : 0.36;
    ctx.fill(area);
    ctx.strokeStyle = colors[j];
    ctx.globalAlpha = 0.2;
    ctx.lineWidth = props.large ? 7 : 5;
    ctx.stroke(line);
    ctx.globalAlpha = 1;
    ctx.lineWidth = props.large ? 2 : 1.6;
    ctx.stroke(line);
  });
  ctx.restore();
  const dot = (cx, cy, color, r) => {
    ctx.fillStyle = color;
    ctx.globalAlpha = 0.24;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 2.3, 0, 7);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, 7);
    ctx.fill();
  };
  const head = n - 1 - shift,
    lo = Math.floor(head);
  fields.value.forEach((k, j) => {
    const a = list[lo]?.[k],
      b = list[Math.ceil(head)]?.[k];
    if (!numeric(a) || !numeric(b)) return;
    dot(edge, y(head === lo ? a : between(a, b, head - lo)), colors[j], 2.6);
  });
  if (!reading.value || !n) return;
  const at = Math.max(0, Math.min(edge, x(index.value)));
  ctx.strokeStyle = colors[2];
  ctx.globalAlpha = 0.8;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(at, 0);
  ctx.lineTo(at, h);
  ctx.stroke();
  fields.value.forEach((k, j) => {
    if (numeric(point.value[k])) dot(at, y(point.value[k]), colors[j], 3);
  });
  // Beside the line, so the curve at the line stays in sight. It changes sides
  // where it would leave the chart.
  const tip = marker.value;
  if (!tip) return;
  const wide = tip.offsetWidth,
    right = at + 9,
    left = right + wide <= w ? right : Math.max(0, at - 9 - wide);
  tip.style.transform = `translateX(${left}px)`;
}
function advance(dt) {
  if (!visible || props.quiet) return false;
  shift = Math.max(0, shift - (dt / pace) * Math.max(1, shift));
  ceiling += (goal - ceiling) * (1 - Math.exp(-dt / 220));
  const settled = Math.abs(goal - ceiling) < goal * 0.003;
  if (settled) ceiling = goal;
  draw();
  return shift > 0 || !settled;
}
function settle() {
  shift = 0;
  ceiling = goal = peak();
  draw();
}
function paint() {
  const probes = labels.value.querySelectorAll("[data-series]");
  colors = [...probes].map((p) => getComputedStyle(p).color);
  colors.push(getComputedStyle(graph.value).color);
  draw();
}
function resize() {
  const ratio = Math.min(2, devicePixelRatio || 1);
  w = graph.value.clientWidth;
  h = graph.value.clientHeight;
  paper.value.width = Math.round(w * ratio);
  paper.value.height = Math.round(h * ratio);
  ctx = paper.value.getContext("2d");
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  draw();
}
onMounted(() => {
  fed = props.samples.length;
  goal = ceiling = peak();
  paint();
  observer = new ResizeObserver(resize);
  observer.observe(graph.value);
  release = onVisible(graph.value, (v) => {
    visible = v;
    if (v) settle();
  });
});
watch(
  () => props.samples,
  (list, old) => {
    const seen = stamp(old?.at(-1)?.timestamp || 0),
      fresh = list.filter((p) => stamp(p.timestamp) > seen).length;
    if (
      fixed.value !== null &&
      !list.some((p) => p.timestamp === fixed.value)
    )
      reset();
    fed += fresh;
    goal = peak();
    if (!visible || props.quiet || old.length < 2 || fresh >= props.span)
      return settle();
    if (!fresh) return play(advance);
    const t = performance.now();
    if (arrivedAt) {
      const gap = Math.min(5000, Math.max(300, (t - arrivedAt) / fresh));
      pace += (gap - pace) * 0.4;
    }
    arrivedAt = t;
    shift = Math.min(4, shift + fresh);
    play(advance);
  },
);
watch(() => props.quiet, settle);
watch([index, reading], () => nextTick(draw));
watch(skin, () => nextTick(paint));
onUnmounted(() => {
  halt(advance);
  release?.();
  observer?.disconnect();
});
function move(e) {
  if (fixed.value !== null) return;
  const r = graph.value.getBoundingClientRect();
  cursor.value = Math.min(1, Math.max(0, (e.clientX - r.left) / (r.width - PEN)));
}
function pin(e) {
  if (fixed.value !== null) return reset();
  move(e);
  fixed.value = point.value.timestamp ?? null;
}
function nudge(by) {
  fixed.value = null;
  const i = Math.max(0, Math.min(final.value, index.value + by));
  cursor.value = 1 - (final.value - i) / (props.span - 1);
}
function reset() {
  cursor.value = null;
  fixed.value = null;
}
</script>
<template>
  <div class="flow" :class="{ largeFlow: large, diskFlow: disk }" @click.stop>
    <div ref="labels" class="flowLabels">
      <div v-for="(k, i) in fields" :key="k">
        <span class="flowName" :class="'series' + i" :data-series="i"
          ><HardDrive v-if="disk" /><ArrowDownLeft v-else-if="!i" /><ArrowUpRight
            v-else
          />{{ names[i] }}</span
        ><b :title="numeric(point[k]) ? `${Math.round(point[k])} B/s` : ''"
          ><Roll :text="size(point[k], true)" :value="point[k]"
        /></b>
      </div>
    </div>
    <div
      ref="graph"
      class="flowGraph"
      tabindex="0"
      role="slider"
      :aria-label="names.join(' / ')"
      :aria-valuenow="index"
      :aria-valuemin="0"
      :aria-valuemax="Math.max(0, final)"
      :aria-valuetext="fields.map((k) => size(point[k], true)).join(' / ')"
      @pointermove="move"
      @pointerleave="fixed === null && reset()"
      @click="pin"
      @blur="reset"
      @keydown.left.prevent="nudge(-1)"
      @keydown.right.prevent="nudge(1)"
      @keydown.esc.stop="reset"
    >
      <canvas ref="paper" aria-hidden="true"></canvas>
      <span v-if="samples.length < 2" class="flowWait">{{
        en ? "Waiting for next sample" : "等待下一次采样"
      }}</span>
      <div v-show="reading" ref="marker" class="flowTip" aria-hidden="true">
        <time>{{ clock(point.timestamp) }}</time>
        <span v-for="(k, i) in fields" :key="k" :class="'series' + i"
          >{{ names[i] }}<b>{{ size(point[k], true) }}</b></span
        >
      </div>
    </div>
  </div>
</template>
<style>
.flow {
  min-width: 0;
}
.series0 {
  color: var(--recv);
}
.series1 {
  color: var(--send);
}
.flowLabels {
  display: flex;
  justify-content: space-between;
  gap: 12px;
}
.flowLabels > div + div {
  text-align: right;
}
.flowName {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
}
.flowLabels > div + div .flowName {
  justify-content: flex-end;
}
.flowLabels b {
  display: block;
  color: var(--ink);
  font-weight: 500;
  font-size: 27px;
  letter-spacing: -0.015em;
}
.flowLabels b .fixed:last-child {
  font-size: 0.56em;
  font-weight: 500;
  color: var(--soft);
  letter-spacing: 0;
}
.flowGraph {
  position: relative;
  height: 46px;
  margin-top: 4px;
  color: var(--soft);
  cursor: crosshair;
  touch-action: pan-y;
  border-radius: 6px;
}
.flowGraph canvas {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  mask-image: linear-gradient(90deg, transparent, #000 16%);
}
.flowTip {
  position: absolute;
  z-index: 3;
  left: 0;
  /* A low chart is no taller than this, so it grows upwards, over the two
     readings it repeats and not over the totals below. */
  bottom: -5px;
  display: grid;
  min-width: 112px;
  padding: 4px 9px;
  border-radius: 8px;
  color: var(--soft);
  background: #1d2023f2;
  box-shadow:
    inset 0 0 0 1px #ffffff1f,
    0 6px 16px -4px #000000b3;
  font-size: 12px;
  line-height: 1.35;
  white-space: nowrap;
  pointer-events: none;
}
.flowTip span {
  display: flex;
  justify-content: space-between;
  gap: 10px;
}
.flowTip b {
  color: var(--ink);
  font-weight: 600;
}
.flowWait {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  font-size: 12px;
}
.largeFlow .flowLabels b {
  font-size: 43px;
  font-weight: 400;
  letter-spacing: -0.035em;
}
.largeFlow .flowGraph {
  height: 104px;
  margin-top: 8px;
}
.largeFlow .flowTip {
  bottom: calc(50% - 29px);
}
.diskFlow .flowLabels b {
  font-size: 18px;
}
.diskFlow .flowGraph {
  height: 34px;
}
</style>
