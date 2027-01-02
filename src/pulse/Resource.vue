<script setup>
// A pictogram that is its own gauge. The chip lights its cells, the memory
// module fills its packages, the disk fills its track.
import { computed, onMounted, onUnmounted, ref } from "vue";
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
// Leading edge of the disk arc, so an alarm has a point of light to pulse.
const tip = computed(() => {
  const a = ((level.value * 3.6 - 90) * Math.PI) / 180;
  return {
    x: (24 + 11 * Math.cos(a)).toFixed(2),
    y: (21.5 + 11 * Math.sin(a)).toFixed(2),
  };
});
// Only animates while on screen; off screen the gauges hold their last frame.
const root = ref(null);
const awake = ref(false);
let release;
onMounted(() => {
  release = onVisible(root.value, (seen) => (awake.value = seen));
});
onUnmounted(() => release?.());
</script>
<template>
  <div
    ref="root"
    class="resource"
    :class="['grade' + loadGrade(value), { named, awake }]"
    :data-resource="kind"
    :title="`${label} ${percent(value)} · ${detail}`"
  >
    <svg viewBox="0 0 48 48" fill="none" aria-hidden="true">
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
        <g class="light">
          <rect
            v-for="(c, i) in cells"
            :key="i"
            class="cell"
            :class="{ on: lit(i, 16) > 0 }"
            :x="c.x"
            :y="c.y"
            width="4.25"
            height="4.25"
            rx="1"
            :style="{
              opacity: lit(i, 16),
              '--o': String(lit(i, 16)),
              '--i': String(i),
            }"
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
        <g class="light">
          <rect
            v-for="(x, i) in packages"
            :key="x"
            class="fillUp"
            :class="{ on: lit(i, 4) > 0 }"
            :x="x"
            y="16.5"
            width="6.7"
            height="11"
            rx="1.2"
            :style="{ '--f': String(lit(i, 4)), '--i': String(i) }"
          />
        </g>
      </template>
      <template v-else>
        <rect class="body" x="5.75" y="3.75" width="36.5" height="40.5" rx="6" />
        <circle class="track" cx="24" cy="21.5" r="11" pathLength="100" />
        <g class="light">
          <circle
            class="arc"
            cx="24"
            cy="21.5"
            r="11"
            pathLength="100"
            :stroke-dasharray="`${level} 100`"
          />
          <circle class="tip" :cx="tip.x" :cy="tip.y" r="2.2" />
        </g>
        <circle class="hub" cx="24" cy="21.5" r="2.4" />
        <g class="arm" :style="{ '--arm': `${-8 - level * 0.2}deg` }">
          <path d="M36.5 38.5 27.5 27" />
          <circle cx="36.5" cy="38.5" r="2.1" />
        </g>
        <path class="line faint" d="M11.5 39h9" />
      </template>
    </svg>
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
/* Load Breath: only CPU, RAM and disk pictograms move, and only above 75%.
   Amber is a slow inspection sweep; red is a faster double beat. */
.resource.grade1 {
  --lit: var(--rtt-mid);
  --cycle: 3.2s;
  --step: 46ms;
  --ram-step: 115ms;
  --seek: 3.2s;
  --tilt: 4.5deg;
  --glow: 8px;
}
.resource.grade2 {
  --lit: var(--rtt-high);
  --cycle: 1.3s;
  --step: 16ms;
  --ram-step: 40ms;
  --seek: 1.3s;
  --tilt: 10deg;
  --glow: 11px;
}
.resource > svg {
  flex: none;
  width: 42px;
  height: 42px;
  overflow: visible;
  transform-origin: 50% 50%;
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
  transform: scaleY(var(--f, 1));
  transform-box: fill-box;
  transform-origin: bottom center;
  animation: fillUp 1.1s var(--ease);
}
.resource .light .cell {
  transform-box: fill-box;
  transform-origin: center;
}
.resource[data-resource="ram"]:is(.grade1, .grade2) .light .fillUp {
  transform-origin: center;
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
.resource .tip {
  opacity: 0;
  transform-box: fill-box;
  transform-origin: center;
}
.resource .hub {
  fill: var(--soft);
}
.resource .arm {
  fill: var(--ink);
  stroke: var(--ink);
  stroke-width: 1.5;
  stroke-linecap: round;
  transform: rotate(var(--arm, -8deg));
  transform-origin: 36.5px 38.5px;
  animation: armIn 1.1s var(--ease);
}

/* --- Alarm motion (grade1 amber / grade2 red) --- */
/* No halo, ring or whole-icon scaling: everything stays inside the pictogram,
   so the alarm reads without the card jumping. */
.resource:is(.grade1, .grade2) .light {
  animation:
    powerOn 1.1s var(--ease),
    lightBreathe var(--cycle) ease-in-out infinite;
}
.resource.grade2 .light {
  animation-name: powerOn, lightThrob;
}
/* CPU: lit cells swell and flash as a wave runs centre-outwards. */
.resource[data-resource="cpu"].grade1 .light rect.on {
  animation: cpuWave var(--cycle) ease-in-out infinite;
  animation-delay: calc(var(--i) * var(--step));
}
.resource[data-resource="cpu"].grade2 .light rect.on {
  animation: cpuBeat var(--cycle) ease-in-out infinite;
  animation-delay: calc(var(--i) * var(--step));
}
/* RAM: a bright pulse runs left to right across the lit packages. */
.resource[data-resource="ram"].grade1 .light rect.on {
  animation: ramScan var(--cycle) ease-in-out infinite;
  animation-delay: calc(var(--i) * var(--ram-step));
}
.resource[data-resource="ram"].grade2 .light rect.on {
  animation: ramBeat var(--cycle) ease-in-out infinite;
  animation-delay: calc(var(--i) * var(--ram-step));
}
/* Disk: the arm sweeps around its real reading, the used arc swells and the
   point of light at its leading edge flashes. */
.resource[data-resource="disk"].grade1 .arm {
  animation:
    armIn 1.1s var(--ease),
    armSeek var(--seek) ease-in-out infinite;
}
.resource[data-resource="disk"].grade2 .arm {
  animation:
    armIn 1.1s var(--ease),
    armThrash var(--seek) ease-in-out infinite;
}
.resource[data-resource="disk"].grade1 .arc {
  animation:
    arcIn 1.1s var(--ease),
    arcBreathe var(--cycle) ease-in-out infinite;
}
.resource[data-resource="disk"].grade2 .arc {
  animation:
    arcIn 1.1s var(--ease),
    arcThrob var(--cycle) ease-in-out infinite;
}
.resource[data-resource="disk"] .tip {
  fill: color-mix(in srgb, var(--lit) 55%, #fff);
}
.resource[data-resource="disk"].grade1 .tip {
  opacity: 1;
  animation: tipBeat var(--cycle) ease-in-out infinite;
}
.resource[data-resource="disk"].grade2 .tip {
  opacity: 1;
  animation: tipBeatUrgent var(--cycle) ease-in-out infinite;
}
@keyframes lightBreathe {
  0%,
  100% {
    filter: drop-shadow(0 0 2.5px color-mix(in srgb, var(--lit) 75%, #0000));
  }
  45% {
    filter: drop-shadow(0 0 3px color-mix(in srgb, var(--lit) 90%, #0000))
      drop-shadow(0 0 var(--glow) var(--lit));
  }
}
@keyframes lightThrob {
  0%,
  36%,
  100% {
    filter: drop-shadow(0 0 2.5px color-mix(in srgb, var(--lit) 75%, #0000));
  }
  8%,
  26% {
    filter: drop-shadow(0 0 3px color-mix(in srgb, var(--lit) 95%, #0000))
      drop-shadow(0 0 var(--glow) var(--lit));
  }
  17% {
    filter: drop-shadow(0 0 2px color-mix(in srgb, var(--lit) 80%, #0000));
  }
}
@keyframes cpuWave {
  0%,
  34%,
  100% {
    opacity: var(--o);
    fill: var(--lit);
    transform: scale(1);
  }
  15% {
    opacity: 1;
    fill: color-mix(in srgb, var(--lit) 30%, #fff);
    transform: scale(1.2);
  }
}
@keyframes cpuBeat {
  0%,
  36%,
  100% {
    opacity: var(--o);
    fill: var(--lit);
    transform: scale(1);
  }
  8%,
  26% {
    opacity: 1;
    fill: color-mix(in srgb, var(--lit) 24%, #fff);
    transform: scale(1.3);
  }
  17% {
    opacity: var(--o);
    fill: var(--lit);
    transform: scale(1);
  }
}
@keyframes ramScan {
  0%,
  36%,
  100% {
    fill: var(--lit);
    transform: scaleY(var(--f)) scale(1);
  }
  17% {
    fill: color-mix(in srgb, var(--lit) 28%, #fff);
    transform: scaleY(var(--f)) scale(1.07);
  }
}
@keyframes ramBeat {
  0%,
  38%,
  100% {
    fill: var(--lit);
    transform: scaleY(var(--f)) scale(1);
  }
  8%,
  26% {
    fill: color-mix(in srgb, var(--lit) 22%, #fff);
    transform: scaleY(var(--f)) scale(1.13);
  }
  17% {
    fill: var(--lit);
    transform: scaleY(var(--f)) scale(1);
  }
}
@keyframes armSeek {
  0%,
  100% {
    transform: rotate(var(--arm));
  }
  22% {
    transform: rotate(calc(var(--arm) + var(--tilt)));
  }
  50% {
    transform: rotate(calc(var(--arm) - var(--tilt) * 0.85));
  }
  74% {
    transform: rotate(calc(var(--arm) + var(--tilt) * 0.45));
  }
}
@keyframes armThrash {
  0%,
  100% {
    transform: rotate(var(--arm));
  }
  8% {
    transform: rotate(calc(var(--arm) + var(--tilt)));
  }
  18% {
    transform: rotate(calc(var(--arm) - var(--tilt) * 0.8));
  }
  28% {
    transform: rotate(calc(var(--arm) + var(--tilt) * 0.9));
  }
  38% {
    transform: rotate(calc(var(--arm) - var(--tilt) * 0.7));
  }
  48% {
    transform: rotate(calc(var(--arm) + var(--tilt) * 0.5));
  }
  58% {
    transform: rotate(var(--arm));
  }
}
@keyframes arcBreathe {
  0%,
  100% {
    stroke-width: 5;
  }
  45% {
    stroke-width: 6.1;
  }
}
@keyframes arcThrob {
  0%,
  36%,
  100% {
    stroke-width: 5;
  }
  8%,
  26% {
    stroke-width: 6.7;
  }
  17% {
    stroke-width: 5.4;
  }
}
@keyframes tipBeat {
  0%,
  30%,
  100% {
    opacity: 0.55;
    transform: scale(0.8);
  }
  14% {
    opacity: 1;
    transform: scale(1.5);
  }
}
@keyframes tipBeatUrgent {
  0%,
  36%,
  100% {
    opacity: 0.55;
    transform: scale(0.8);
  }
  8%,
  26% {
    opacity: 1;
    transform: scale(1.72);
  }
  17% {
    opacity: 0.6;
    transform: scale(0.9);
  }
}
/* Off screen: hold the current frame. Paused or reduced motion: freeze too. */
.resource:not(.awake) .light,
.resource:not(.awake) .light rect,
.resource:not(.awake) .arc,
.resource:not(.awake) .tip,
.resource:not(.awake) .arm,
.app.held .resource .light,
.app.held .resource .light rect,
.app.held .resource .arc,
.app.held .resource .tip,
.app.held .resource .arm {
  animation-play-state: paused;
}
@media (prefers-reduced-motion: reduce) {
  .resource .light,
  .resource .light rect,
  .resource .arc,
  .resource .tip,
  .resource .arm {
    animation: none !important;
  }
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
