<script setup>
import { ref, computed, onMounted, onUnmounted, watch, useId } from "vue";
import { ArrowDownLeft, ArrowUpRight, HardDrive } from "lucide-vue-next";
import { numeric, size, clock } from "./metrics.js";
const props = defineProps({
  samples: Array,
  quiet: Boolean,
  en: Boolean,
  large: Boolean,
  disk: Boolean,
});
const uid = "flow" + useId().replace(/\W/g, ""),
  el = ref(null),
  cursor = ref(null),
  locked = ref(false);
const names = computed(() =>
  props.disk
    ? props.en
      ? ["Read", "Write"]
      : ["读", "写"]
    : props.en
      ? ["Down", "Up"]
      : ["下行", "上行"],
);
const fields = computed(() =>
  props.disk ? ["read", "write"] : ["down", "up"],
);
const fixed = ref(null);
const index = computed(() =>
  cursor.value === null
    ? props.samples.length - 1
    : locked.value
      ? Math.max(
          0,
          props.samples.findIndex((p) => p.timestamp === fixed.value),
        )
      : Math.round(cursor.value * (props.samples.length - 1)),
);
const point = computed(() => props.samples[index.value] || {});
const xAt = (i) =>
  props.samples.length < 2 ? 100 : (i * 100) / (props.samples.length - 1);
const ceiling = computed(() =>
  Math.max(
    1,
    ...props.samples
      .flatMap((s) => fields.value.map((k) => s[k]))
      .filter(numeric),
  ),
);
let frame = 0,
  observer,
  visible = true,
  previous = [],
  nodes = [];
function target() {
  return fields.value.map((k) =>
    props.samples.map((s) =>
      numeric(s[k]) ? 48 - (43 * s[k]) / ceiling.value : null,
    ),
  );
}
function draw(series) {
  previous = series;
  for (let i = 0; i < 2; i++) {
    const values = series[i],
      n = values.length,
      part = nodes[i];
    if (!part) continue;
    let path = "",
      area = "",
      start = null,
      lastX,
      lastY;
    function close() {
      if (start !== null) {
        area += `L${lastX} 50H${start}Z`;
        start = null;
      }
    }
    for (let j = 0; j < n; j++) {
      const v = values[j];
      if (v === null) {
        close();
        continue;
      }
      const x = n < 2 ? 300 : Math.round((j * 3000) / (n - 1)) / 10,
        y = Math.round(v * 100) / 100;
      let segment = `M${x} ${y}`;
      if (start !== null) {
        const mid = (lastX + x) / 2;
        segment = `C${mid} ${lastY} ${mid} ${y} ${x} ${y}`;
      } else start = x;
      path += segment;
      area += segment;
      lastX = x;
      lastY = y;
    }
    close();
    part.line.setAttribute("d", path);
    part.fill.setAttribute("d", area);
    part.dot.style.display = numeric(values.at(-1)) ? "" : "none";
    part.dot.style.top = (values.at(-1) || 0) * 2 + "%";
  }
}
function paint(animate = true) {
  cancelAnimationFrame(frame);
  const dest = target();
  if (!visible || document.hidden) return;
  if (!animate || props.quiet || previous[0]?.length < 2 || !previous.length)
    return draw(dest);
  // Map the last rendered curve to the incoming sample count. Never write tweened points back to the feed.
  const from = dest.map((arr, k) =>
    arr.map((v, i) => {
      const a = previous[k];
      const f = ((a.length - 1) * i) / Math.max(1, arr.length - 1),
        j = Math.floor(f),
        l = a[j],
        r = a[Math.ceil(f)];
      return numeric(l) && numeric(r) ? l + (r - l) * (f - j) : v;
    }),
  );
  const t0 = performance.now();
  const step = (t) => {
    const u = Math.min(1, Math.max(0, (t - t0) / 540));
    const f = 1 - (1 - u) ** 3 * (1 + 3 * u);
    if (u >= 1 || !visible || props.quiet) {
      draw(dest);
      return;
    }
    draw(
      dest.map((a, k) =>
        a.map((v, j) =>
          v === null ? null : from[k][j] + (v - from[k][j]) * f,
        ),
      ),
    );
    frame = requestAnimationFrame(step);
  };
  frame = requestAnimationFrame(step);
  nodes.forEach((node, i) => {
    if (Math.abs(dest[i].at(-1) - from[i].at(-1)) > 1)
      node.dot.animate(
        [
          { scale: "1" },
          { scale: "1.8", offset: 0.43 },
          { scale: ".82", offset: 0.69 },
          { scale: "1" },
        ],
        { duration: 510, easing: "ease-out" },
      );
  });
}
onMounted(() => {
  nodes = [0, 1].map((i) => ({
    line: el.value.querySelector(".stroke" + i),
    fill: el.value.querySelector(".fill" + i),
    dot: el.value.querySelector(".dot" + i),
  }));
  paint(false);
  observer = new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    if (visible) paint(false);
  });
  observer.observe(el.value);
});
watch(
  () => props.samples,
  () => {
    if (locked.value && !props.samples.some((p) => p.timestamp === fixed.value))
      reset();
    paint();
  },
);
watch(
  () => props.quiet,
  () => paint(false),
);
onUnmounted(() => {
  cancelAnimationFrame(frame);
  observer?.disconnect();
});
function move(e) {
  if (locked.value) return;
  const b = el.value.getBoundingClientRect();
  cursor.value = Math.min(1, Math.max(0, (e.clientX - b.left) / b.width));
}
function pin(e) {
  if (locked.value) {
    locked.value = false;
    cursor.value = null;
    return;
  }
  move(e);
  fixed.value = point.value.timestamp;
  locked.value = true;
}
function reset() {
  cursor.value = null;
  locked.value = false;
}
</script>
<template>
  <div class="flow" :class="{ bigFlow: large, ioFlow: disk }" @click.stop>
    <div class="flowLabels">
      <div v-for="(k, i) in fields" :key="k" :class="'dir' + i">
        <HardDrive v-if="disk" /><ArrowDownLeft v-else-if="!i" /><ArrowUpRight
          v-else
        /><span>{{ names[i] }}</span
        ><b :title="numeric(point[k]) ? `${point[k]} B/s` : ''">{{
          size(point[k], true)
        }}</b>
      </div>
    </div>
    <div
      class="flowGraph"
      ref="el"
      @pointermove="move"
      @pointerleave="!locked && reset()"
      @click="pin"
      @blur="reset"
      tabindex="0"
      role="slider"
      :aria-label="names.join(' / ')"
      :aria-valuenow="index"
      :aria-valuemin="0"
      :aria-valuemax="Math.max(0, samples.length - 1)"
      :aria-valuetext="fields.map((k) => size(point[k], true)).join(' / ')"
      @keydown.left.prevent="cursor = xAt(Math.max(0, index - 1)) / 100"
      @keydown.right.prevent="
        cursor = xAt(Math.min(samples.length - 1, index + 1)) / 100
      "
      @keydown.esc.stop="reset"
    >
      <svg viewBox="0 0 300 50" preserveAspectRatio="none" aria-hidden="true">
        <path
          d="M0 12H300M0 25H300M0 38H300M0 49H300"
          fill="none"
          stroke="currentColor"
          opacity=".15"
          stroke-dasharray="2 3"
          vector-effect="non-scaling-stroke"
        />
        <g v-for="(k, i) in fields" :key="k" :class="'dir' + i">
          <defs>
            <linearGradient :id="uid + i" x1="0" x2="0" y1="0" y2="1">
              <stop stop-color="currentColor" stop-opacity=".32" />
              <stop offset="1" stop-color="currentColor" stop-opacity=".015" />
            </linearGradient>
          </defs>
          <path :class="'fill' + i" :fill="`url(#${uid + i})`" />
          <path
            :class="'stroke' + i"
            fill="none"
            stroke="currentColor"
            :stroke-width="large ? 2.3 : 1.75"
            stroke-linecap="round"
            vector-effect="non-scaling-stroke"
          />
        </g></svg
      ><i v-for="i in [0, 1]" :class="['flowDot', 'dot' + i, 'dir' + i]"></i>
      <span v-if="samples.length < 2" class="waitingFlow">{{
        en ? "Waiting for next sample" : "等待下一次采样"
      }}</span>
      <div
        v-if="cursor !== null"
        class="flowCursor"
        :style="{ left: xAt(index) + '%' }"
      >
        <small :style="{ transform: `translateX(-${xAt(index)}%)` }">{{
          clock(point.timestamp)
        }}</small>
      </div>
    </div>
  </div>
</template>
<style>
.flow {
  min-width: 0;
  --receive: var(--blue);
  --send: var(--teal);
}
.dir0 {
  color: var(--receive);
}
.dir1 {
  color: var(--send);
}
.flowLabels,
.flowLabels > div {
  display: flex;
  align-items: center;
  gap: 4px;
}
.flowLabels {
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}
.flowLabels > div {
  font-size: 11px;
  font-weight: 600;
}
.flowLabels b {
  font-size: 12px;
  font-weight: 600;
  color: var(--ink);
}
.flowGraph {
  height: 38px;
  position: relative;
  margin: 5px 4px 0 0;
  color: var(--soft);
  cursor: crosshair;
  touch-action: pan-y;
  outline-offset: 3px;
}
.flowGraph svg {
  display: block;
  width: 100%;
  height: 100%;
  overflow: visible;
}
.flowDot {
  width: 6px;
  height: 6px;
  position: absolute;
  right: 0;
  translate: 50% -50%;
  background: currentColor;
  border-radius: 50%;
  box-shadow:
    0 0 0 3px color-mix(in srgb, currentColor 15%, transparent),
    0 0 10px currentColor;
}
.flowCursor {
  position: absolute;
  top: 0;
  bottom: 0;
  border-left: 1px dashed currentColor;
  pointer-events: none;
}
.flowCursor small {
  position: absolute;
  border-radius: 5px;
  background: var(--ink);
  color: var(--panel);
  padding: 2px 5px;
  white-space: nowrap;
  z-index: 1;
}
.waitingFlow {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  font-size: 11px;
}
.bigFlow .flowGraph {
  height: clamp(62px, 5.2vw, 94px);
  margin-top: 10px;
}
.bigFlow .flowLabels > div {
  font-size: 12px;
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 1px 4px;
}
.bigFlow b {
  grid-column: 1/-1;
  font-size: clamp(17px, 1.48vw, 26px);
  letter-spacing: -0.04em;
}
.bigFlow .flowLabels > div:nth-child(2) {
  text-align: right;
  grid-template-columns: 1fr auto;
}
.bigFlow .dir1 svg {
  justify-self: end;
}
.ioFlow .flowGraph {
  height: 27px;
}
.ioFlow {
  grid-column: 1/-1;
}
</style>
