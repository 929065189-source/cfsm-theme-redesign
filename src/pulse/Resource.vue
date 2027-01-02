<script setup>
// A pictogram that is its own gauge. The chip lights its cells, the memory
// module fills its packages, the disk fills its track. From 75% the lit part
// runs hot, and the heat shows along the lower edge of the glass.
import { computed, onMounted, onUnmounted, ref, useId } from "vue";
import Roll from "./Roll.vue";
import { loadGrade, loadText, percent } from "./metrics.js";
import { onVisible } from "./motion.js";
const props = defineProps({
  kind: String,
  label: String,
  value: Number,
  detail: String,
  // The detail page has room for the name next to the picture.
  named: Boolean,
});
const level = computed(() => Math.min(100, Math.max(0, props.value || 0)));
// Cells light from the centre outwards, in no obvious row order.
const order = [5, 10, 6, 9, 1, 14, 4, 11, 13, 2, 8, 7, 0, 15, 3, 12];
const cells = order.map((n) => ({
  x: 14 + (n % 4) * 5.25,
  y: 14 + Math.floor(n / 4) * 5.25,
}));
const lit = (i, parts) =>
  Math.min(1, Math.max(0, (level.value * parts) / 100 - i));
const pins = [16, 21.33, 26.66, 32];
const packages = [7, 16.1, 25.2, 34.3];
const contacts = Array.from({ length: 11 }, (_, i) => 7.5 + i * 3.3).filter(
  (x) => Math.abs(x - 20.7) > 1,
);

const grade = computed(() => loadGrade(props.value));
const hot = computed(() => grade.value > 0);
const clip = useId();
const f = (n) => +n.toFixed(2);
// A rounded box standing on `bottom`, filled to height h.
function bar(x, bottom, w, h, r) {
  const q = Math.min(r, h / 2);
  const arc = (dx, dy) => `a${f(q)} ${f(q)} 0 0 1 ${f(dx)} ${f(dy)}`;
  return `M${f(x + q)} ${f(bottom - h)}h${f(w - 2 * q)}${arc(q, q)}v${f(h - 2 * q)}${arc(-q, q)}h${f(2 * q - w)}${arc(-q, -q)}v${f(2 * q - h)}${arc(q, -q)}Z`;
}
// Everything that is lit, as one outline for the heat to show through.
const outline = computed(() => {
  const bars = (list, parts, bottom, w, h, r) =>
    list
      .map((at, i) => [at, h * lit(i, parts)])
      .filter(([, tall]) => tall > 0.3)
      .map(([at, tall]) => bar(at.x ?? at, bottom(at), w, tall, r))
      .join("");
  if (props.kind === "cpu")
    return bars(cells, 16, (c) => c.y + 4.25, 4.25, 4.25, 1);
  if (props.kind === "ram") return bars(packages, 4, () => 27.5, 6.7, 11, 1.2);
  const turn = (Math.min(99.9, level.value) / 100) * 2 * Math.PI;
  const at = (r) =>
    `${f(24 + r * Math.sin(turn))} ${f(21.5 - r * Math.cos(turn))}`;
  return `M24 8A13.5 13.5 0 1 1 ${at(13.5)}L${at(8.5)}A8.5 8.5 0 1 0 24 13Z`;
});

// Off screen the heat stands still.
const root = ref(null);
const seen = ref(false);
let release;
onMounted(() => {
  release = onVisible(root.value, (on) => (seen.value = on));
});
onUnmounted(() => release?.());
</script>
<template>
  <div
    ref="root"
    class="resource"
    :class="['grade' + grade, { named, hot, seen }]"
    :data-resource="kind"
    :title="`${label} ${percent(value)} · ${detail}`"
  >
    <div v-if="hot" class="heatSill" aria-hidden="true"><i></i><i></i></div>
    <div class="pict" aria-hidden="true">
      <div v-if="hot" class="heatGlow">
        <div :style="{ clipPath: `url(#${clip})` }"></div>
      </div>
      <svg viewBox="0 0 48 48" fill="none">
        <clipPath v-if="hot" :id="clip" clipPathUnits="objectBoundingBox">
          <path transform="scale(.0208333)" :d="outline" />
        </clipPath>
        <template v-if="kind === 'cpu'">
          <g class="line faint">
            <path
              v-for="p in pins"
              :key="p"
              :d="`M${p} 8.5V4.5M${p} 43.5V39.5M8.5 ${p}H4.5M43.5 ${p}H39.5`"
            />
          </g>
          <rect class="body" x="8.75" y="8.75" width="30.5" height="30.5" rx="5" />
          <rect
            v-for="(c, i) in cells"
            :key="i"
            class="cellOff"
            :x="c.x"
            :y="c.y"
            width="4.25"
            height="4.25"
            rx="1"
          />
          <g v-if="!hot" class="light">
            <rect
              v-for="(c, i) in cells"
              :key="i"
              :x="c.x"
              :y="c.y"
              width="4.25"
              height="4.25"
              rx="1"
              :style="{ opacity: lit(i, 16) }"
            />
          </g>
        </template>
        <template v-else-if="kind === 'ram'">
          <path
            class="body"
            d="M5.5 12.75h37a2.75 2.75 0 0 1 2.75 2.75v4a2 2 0 0 0 0 4v7.75H2.75V23.5a2 2 0 0 0 0-4v-4a2.75 2.75 0 0 1 2.75-2.75Z"
          />
          <g class="line faint">
            <path v-for="x in contacts" :key="x" :d="`M${x} 33v3.5`" />
          </g>
          <rect
            v-for="x in packages"
            :key="x"
            class="cellOff"
            :x="x"
            y="16.5"
            width="6.7"
            height="11"
            rx="1.2"
          />
          <g v-if="!hot" class="light">
            <rect
              v-for="(x, i) in packages"
              :key="x"
              class="fillUp"
              :x="x"
              y="16.5"
              width="6.7"
              height="11"
              rx="1.2"
              :style="{ transform: `scaleY(${lit(i, 4)})` }"
            />
          </g>
        </template>
        <template v-else>
          <rect class="body" x="5.75" y="3.75" width="36.5" height="40.5" rx="6" />
          <circle class="track" cx="24" cy="21.5" r="11" pathLength="100" />
          <g v-if="!hot" class="light">
            <circle
              class="arc"
              cx="24"
              cy="21.5"
              r="11"
              pathLength="100"
              :stroke-dasharray="`${level} 100`"
            />
          </g>
          <circle class="hub" cx="24" cy="21.5" r="2.4" />
          <path class="line faint" d="M11.5 39h9" />
        </template>
      </svg>
      <div v-if="hot" class="heat" :style="{ clipPath: `url(#${clip})` }">
        <i></i><i></i><i></i>
      </div>
      <svg v-if="kind === 'disk'" viewBox="0 0 48 48" fill="none">
        <g class="arm" :style="{ transform: `rotate(${-8 - level * 0.2}deg)` }">
          <path d="M36.5 38.5 27.5 27" />
          <circle cx="36.5" cy="38.5" r="2.1" />
        </g>
      </svg>
    </div>
    <div class="resourceText">
      <small v-if="named">{{ label }}</small
      ><span v-else class="sr">{{ label }}</span>
      <b><Roll :text="loadText(value)" :value="value" /></b>
      <small>{{ detail }}</small>
    </div>
  </div>
</template>
<style>
.resource {
  --lit: var(--accent);
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}
.resource.grade1 {
  --lit: var(--rtt-mid);
  --deep: #a84a00;
  --mid: #ff9d1c;
  --white: #fff1c9;
  --pace: 7s;
}
.resource.grade2 {
  --lit: var(--rtt-high);
  --deep: #a50a24;
  --mid: #ff3340;
  --white: #ffe6d2;
  --pace: 3.6s;
}
.resource > .pict {
  position: relative;
  flex: none;
  width: 42px;
  height: 42px;
}
.pict > * {
  position: absolute;
  inset: 0;
}
.pict > svg {
  width: 100%;
  height: 100%;
  overflow: visible;
}
.resource .body {
  fill: #ffffff08;
  stroke: var(--soft);
  stroke-width: 1.3;
  stroke-opacity: 0.75;
}
.resource .line {
  stroke: var(--soft);
  stroke-width: 1.3;
  stroke-linecap: round;
}
.resource .faint {
  stroke-opacity: 0.55;
}
.resource .cellOff {
  fill: #ffffff12;
}
.resource .light {
  fill: var(--lit);
  filter: drop-shadow(0 0 2.5px color-mix(in srgb, var(--lit) 75%, #0000));
  animation: powerOn 1.1s var(--ease);
}
.resource .fillUp {
  transform-box: fill-box;
  transform-origin: bottom;
  animation: fillUp 1.1s var(--ease);
}
/* They light up once. After that a card moves by a cell or two a second, which
   needs no tween: easing thirty of these in SVG keeps the page repainting. */
@keyframes powerOn {
  from {
    opacity: 0;
  }
}
@keyframes fillUp {
  from {
    transform: scaleY(0);
  }
}
@keyframes arcIn {
  from {
    stroke-dasharray: 0 100;
  }
}
@keyframes armIn {
  from {
    transform: rotate(16deg);
  }
}
.resource.named .light rect {
  transition:
    opacity 0.6s var(--ease),
    transform 0.9s var(--ease);
}
.resource.named :is(.arc, .arm) {
  transition:
    stroke-dasharray 0.9s var(--ease),
    transform 0.9s var(--ease);
}
.resource .track,
.resource .arc {
  stroke-width: 5;
  transform: rotate(-90deg);
  transform-origin: 24px 21.5px;
}
.resource .track {
  stroke: #ffffff12;
}
.resource .arc {
  fill: none;
  stroke: var(--lit);
  animation: arcIn 1.1s var(--ease);
}
.resource .hub {
  fill: var(--soft);
}
.resource .arm {
  fill: var(--ink);
  stroke: var(--ink);
  stroke-width: 1.5;
  stroke-linecap: round;
  transform-origin: 36.5px 38.5px;
  animation: armIn 1.1s var(--ease);
}

/* ---------- heat ---------- */
/* Every moving part below is a plain layer that only moves or fades, so it
   costs the page no repaint. --run stops them all: off screen, and paused. */
.resource {
  --run: paused;
}
.resource.seen {
  --run: running;
}
.app.held .resource,
:is(.unit, .detail)[data-signal="offline"] .resource {
  --run: paused;
}
.resource.hot .body {
  stroke: color-mix(in srgb, var(--mid) 55%, var(--soft));
  stroke-opacity: 0.9;
}
.heatGlow {
  filter: blur(6px) saturate(1.25);
  animation: powerOn 1.1s var(--ease);
}
.heatGlow > div {
  height: 100%;
  background: var(--mid);
}
.heat {
  overflow: hidden;
  background: linear-gradient(160deg, var(--mid), var(--deep));
  animation: powerOn 1.1s var(--ease);
}
.heat i {
  position: absolute;
  left: 8.3%;
  top: 4.2%;
  width: 83.4%;
  height: 83.4%;
  border-radius: 50%;
  will-change: transform;
}
.heat i:nth-child(1) {
  background: radial-gradient(closest-side, var(--deep) 20%, transparent);
  animation: heatA calc(var(--pace) * 1.3) ease-in-out infinite var(--run);
}
.heat i:nth-child(2) {
  background: radial-gradient(closest-side, var(--mid) 30%, transparent);
  animation: heatB calc(var(--pace) * 1.7) ease-in-out infinite var(--run);
}
.heat i:nth-child(3) {
  background: radial-gradient(
    closest-side,
    #fff,
    var(--white) 32%,
    color-mix(in srgb, var(--mid) 70%, transparent) 62%,
    transparent
  );
  animation: heatC var(--pace) ease-in-out infinite var(--run);
}
@keyframes heatA {
  0%,
  100% {
    transform: translate(35%, 30%);
  }
  50% {
    transform: translate(-40%, -20%);
  }
}
@keyframes heatB {
  0%,
  100% {
    transform: translate(-30%, 35%);
  }
  50% {
    transform: translate(40%, -30%);
  }
}
@keyframes heatC {
  0%,
  100% {
    transform: translate(-32%, -22%) scale(0.8);
  }
  30% {
    transform: translate(22%, -17%);
  }
  60% {
    transform: translate(27%, 27%) scale(0.85);
  }
  82% {
    transform: translate(-22%, 22%);
  }
}
/* Memory is a row, so the heat runs along it. */
[data-resource="ram"] > .pict > .heat i:nth-child(3) {
  animation-name: heatRow;
}
@keyframes heatRow {
  0%,
  100% {
    transform: translateX(-50%);
  }
  50% {
    transform: translateX(50%);
  }
}
/* A disk turns, so the heat goes round with it. */
[data-resource="disk"] > .pict > .heat i {
  display: none;
}
[data-resource="disk"] > .pict > .heat i:nth-child(1) {
  display: block;
  top: 3.1%;
  background: conic-gradient(
    var(--deep),
    var(--mid) 30%,
    var(--white) 52%,
    #fff 58%,
    var(--mid) 66%,
    var(--deep)
  );
  animation: heatTurn var(--pace) linear infinite var(--run);
}
@keyframes heatTurn {
  to {
    transform: rotate(1turn);
  }
}
/* The light on the lower edge. The gauge itself is not positioned: the light
   takes its column from the gauge and its height from the glass. It falls off
   upwards and fades before the next gauge, so readings keep a dark ground. */
.heatSill {
  position: absolute;
  bottom: 1px;
  width: 31%;
  height: 64px;
  margin-left: -16px;
  overflow: hidden;
  pointer-events: none;
  -webkit-mask: linear-gradient(90deg, #0000, #000 26%, #000 70%, #0000);
  mask: linear-gradient(90deg, #0000, #000 26%, #000 70%, #0000);
  border-bottom: 1.5px solid;
  border-image: linear-gradient(
      90deg,
      #0000 4%,
      var(--mid) 24%,
      var(--white) 46%,
      var(--mid) 70%,
      #0000 94%
    )
    1;
  animation: powerOn 1.1s var(--ease);
}
.resource > :not(.heatSill) {
  position: relative;
  z-index: 1;
}
.heatSill i {
  position: absolute;
}
.heatSill i:nth-child(1) {
  inset: 0;
  background: radial-gradient(
    ellipse 56% 92% at 46% 100%,
    color-mix(in srgb, var(--mid) 46%, transparent),
    color-mix(in srgb, var(--deep) 42%, transparent) 42%,
    transparent
  );
  will-change: opacity;
  animation: heatSwell var(--pace) ease-in-out infinite var(--run);
}
.heatSill i:nth-child(2) {
  left: 12%;
  bottom: -19px;
  width: 64%;
  height: 36px;
  background: radial-gradient(
    closest-side,
    color-mix(in srgb, var(--white) 80%, transparent),
    color-mix(in srgb, var(--mid) 62%, transparent) 42%,
    transparent
  );
  will-change: transform;
  animation: heatWander calc(var(--pace) * 1.4) ease-in-out infinite var(--run);
}
@keyframes heatSwell {
  0%,
  100% {
    opacity: 0.55;
  }
  50% {
    opacity: 1;
  }
}
@keyframes heatWander {
  0%,
  100% {
    transform: translateX(-30%);
  }
  50% {
    transform: translateX(34%);
  }
}
.resource.hot .resourceText small {
  color: color-mix(in srgb, var(--white) 82%, var(--soft));
}
/* The detail page has a fourth column for the curve. */
.quick .heatSill {
  width: 19%;
  height: 84px;
}
@media (max-width: 1060px) {
  /* There the curve sits below the gauges, so each gauge keeps its own light. */
  .quick .resource {
    position: relative;
  }
  .quick .heatSill {
    bottom: -10px;
    width: calc(100% + 24px);
  }
}
@media (min-width: 1160px) {
  .tableMode .heatSill {
    width: 16%;
    height: 48px;
  }
}
/* An offline node shows its last snapshot. That is a record, not an alarm. */
:is(.unit, .detail)[data-signal="offline"] .heatSill {
  display: none;
}
.resourceText {
  min-width: 0;
  line-height: 1.25;
}
.resourceText b {
  display: block;
  font-size: 22px;
  font-weight: 500;
  letter-spacing: -0.01em;
}
.grade1 .resourceText b,
.grade2 .resourceText b {
  color: var(--lit);
}
.resourceText b .fixed:last-child {
  font-size: 0.62em;
  color: var(--soft);
}
.resourceText small {
  display: block;
  color: var(--soft);
  white-space: nowrap;
}
</style>
