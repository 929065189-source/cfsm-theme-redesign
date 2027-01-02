<script setup>
// A pictogram that is its own gauge. The chip lights its cells, the memory
// module fills its packages, the disk fills its track.
import { computed } from "vue";
import Roll from "./Roll.vue";
import { loadGrade, loadText, percent } from "./metrics.js";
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
</script>
<template>
  <div
    class="resource"
    :class="['grade' + loadGrade(value), { named }]"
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
        <g class="light">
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
        <g class="light">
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
        <g class="arm" :style="{ transform: `rotate(${-8 - level * 0.2}deg)` }">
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
.resource.grade1 {
  --lit: var(--rtt-mid);
}
.resource.grade2 {
  --lit: var(--rtt-high);
}
.resource > svg {
  flex: none;
  width: 42px;
  height: 42px;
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
