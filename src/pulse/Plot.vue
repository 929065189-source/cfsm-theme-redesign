<script setup>
import { computed, ref, useId } from "vue";
import {
  numeric,
  stamp,
  clock,
  size,
  pingColor,
  pingText,
  lossColor,
  lossText,
  loadColor,
  loadText,
} from "./metrics.js";
import Roll from "./Roll.vue";
const isLoss = computed(() => String(props.series[0]?.[0]).startsWith("loss_"));
const tone = (v) =>
  props.unit === " ms"
    ? pingColor(v)
    : isLoss.value
      ? lossColor(v)
      : props.unit === "%" && v >= 75
        ? loadColor(v)
        : undefined;
const axisTime = (t) =>
  span.value < 86400000
    ? clock(t)
    : new Date(stamp(t)).toLocaleString(props.en ? "en-GB" : "zh-CN", {
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      });
const props = defineProps({
  data: Array,
  series: Array,
  unit: String,
  mini: Boolean,
  en: Boolean,
  title: String,
});
const uid = "p" + useId().replace(/\W/g, ""),
  hidden = ref([]),
  pos = ref(null);
const read = (r, k) => (typeof k === "function" ? k(r) : r[k]);
const fmt = (v) =>
  v === null
    ? props.en
      ? "Timeout"
      : "超时"
    : !numeric(v)
      ? "—"
      : props.unit === "speed"
        ? size(v, true)
        : props.unit === " ms"
          ? pingText(v)
          : isLoss.value
            ? lossText(v)
            : loadText(v);
const active = computed(() =>
  props.series.filter((s) => !hidden.value.includes(s[1])),
);
const top = computed(() =>
  Math.max(
    props.unit === "%" ? 100 : 1,
    ...active.value.flatMap((s) =>
      props.data
        .map((r) => read(r, s[0]))
        .filter(numeric)
        .map((v) => (props.unit === "%" ? v : v * 1.08)),
    ),
  ),
);
const start = computed(() => stamp(props.data[0]?.timestamp)),
  span = computed(() =>
    Math.max(1, stamp(props.data.at(-1)?.timestamp) - start.value),
  );
const x = (r) =>
  props.data.length === 1
    ? 500
    : ((stamp(r.timestamp) - start.value) / span.value) * 1000;
const y = (v) => 190 - (180 * v) / top.value;
const paths = computed(() =>
  active.value.map(([key, label, color], i) => {
    let path = "",
      area = "",
      begin = null,
      last,
      breaks = [];
    function close() {
      if (begin !== null) {
        area += " L" + last + " 196 L" + begin + " 196 Z ";
        begin = null;
      }
    }
    for (const r of props.data) {
      const v = read(r, key),
        xx = x(r);
      if (!numeric(v)) {
        close();
        if (v === null) breaks.push(xx);
        continue;
      }
      const piece =
        (begin === null ? "M" : "L") +
        xx.toFixed(2) +
        " " +
        y(v).toFixed(2) +
        " ";
      path += piece;
      area += piece;
      if (begin === null) begin = xx;
      last = xx;
    }
    close();
    const v = read(props.data.at(-1) || {}, key);
    return {
      path,
      area,
      color,
      id: uid + i,
      end: numeric(v) ? y(v) : null,
      last,
      breaks,
    };
  }),
);
const current = computed(() =>
  pos.value === null
    ? null
    : props.data.reduce(
        (a, b) =>
          !a || Math.abs(x(b) - pos.value) < Math.abs(x(a) - pos.value) ? b : a,
        null,
      ),
);
// The value under the cursor, or the latest reading of that line.
function shown(key) {
  if (current.value) return read(current.value, key);
  for (let i = props.data.length - 1; i >= 0; i--) {
    const v = read(props.data[i], key);
    if (numeric(v) || v === null) return v;
  }
}
function move(e) {
  const bounds = e.currentTarget.getBoundingClientRect();
  pos.value = ((e.clientX - bounds.left) / bounds.width) * 1000;
}
function toggle(l) {
  if (hidden.value.includes(l))
    hidden.value = hidden.value.filter((v) => v !== l);
  else if (active.value.length > 1) hidden.value.push(l);
}
</script>
<template>
  <section :class="['plot', { mini }]">
    <div class="plotHead" v-if="!mini">
      <h3>{{ title }}</h3>
      <div class="legends">
        <button
          v-for="[key, label, color] in series"
          :key="label"
          :class="{ muted: hidden.includes(label) }"
          :aria-pressed="!hidden.includes(label)"
          @click="toggle(label)"
        >
          <i :style="{ background: color }"></i>{{ label
          }}<b v-if="data.length" :style="{ color: tone(shown(key)) }"
            ><Roll :text="fmt(shown(key))" :value="shown(key) ?? undefined"
          /></b>
        </button>
      </div>
    </div>
    <div
      class="graph"
      @pointermove="move"
      @pointerleave="pos = null"
      @pointerdown="move"
    >
      <svg
        v-if="data.length"
        viewBox="0 0 1000 200"
        preserveAspectRatio="none"
        width="100%"
        height="100%"
        aria-hidden="true"
      >
        <defs>
          <linearGradient
            v-for="p in paths"
            :id="p.id"
            :key="p.id"
            x1="0"
            x2="0"
            y1="0"
            y2="1"
          >
            <!-- Stacked fills turn to mud, so crowded charts are lines only. -->
            <stop
              :stop-color="p.color"
              :stop-opacity="paths.length > 2 ? 0 : paths.length > 1 ? 0.13 : 0.24"
            />
            <stop offset="100%" :stop-color="p.color" stop-opacity="0" />
          </linearGradient>
        </defs>
        <g v-if="unit === ' ms'" class="latencyZones">
          <rect
            v-for="[low, high] in [
              [0, 120],
              [120, 300],
              [300, Infinity],
            ]"
            :key="low"
            x="0"
            width="1000"
            :y="y(Math.min(high, top))"
            :height="Math.max(0, y(low) - y(Math.min(high, top)))"
            :fill="pingColor(low)"
            opacity=".05"
          />
          <path
            v-for="limit in [120, 300].filter((n) => n < top)"
            :key="limit"
            :d="`M0 ${y(limit)}H1000`"
            :stroke="pingColor(limit)"
            stroke-dasharray="5 5"
            opacity=".6"
            vector-effect="non-scaling-stroke"
          />
        </g>
        <path
          v-for="j in 4"
          :key="j"
          :d="`M0 ${j * 48}H1000`"
          stroke="var(--line)"
          stroke-opacity=".7"
          stroke-width=".75"
          vector-effect="non-scaling-stroke"
        />
        <g v-for="p in paths" :key="p.id">
          <path :d="p.area" :fill="`url(#${p.id})`" />
          <path
            :d="p.path"
            fill="none"
            :stroke="p.color"
            stroke-linejoin="round"
            stroke-linecap="round"
            stroke-width="1.6"
            vector-effect="non-scaling-stroke"
          />
          <path
            v-for="b in p.breaks"
            :key="b"
            :d="`M${b} 182v12`"
            stroke="var(--timeout)"
            stroke-width="3"
            vector-effect="non-scaling-stroke"
          />
        </g>
      </svg>
      <span
        v-for="p in paths"
        :key="p.id"
        v-show="p.end !== null"
        class="beacon"
        :style="{
          left: p.last / 10 + '%',
          top: p.end / 2 + '%',
          color: p.color,
        }"
      ></span>
      <template v-if="current">
        <span
          v-for="[k, l, c] in active"
          v-show="numeric(read(current, k))"
          :key="l"
          class="bead"
          :style="{
            left: x(current) / 10 + '%',
            top: y(read(current, k) || 0) / 2 + '%',
            color: c,
          }"
        ></span>
      </template>
      <div
        v-if="current"
        class="cursor"
        :style="{ left: x(current) / 10 + '%' }"
      >
        <div class="tip" :class="{ flip: x(current) > 500 }">
          <strong
            >{{ new Date(stamp(current.timestamp)).toLocaleDateString() }} ·
            {{ clock(current.timestamp) }}</strong
          >
          <div v-for="[k, l, c] in active" :key="l">
            <i :style="{ background: c }"></i>{{ l }}　<b
              :style="{ color: tone(read(current, k)) }"
              >{{ fmt(read(current, k)) }}</b
            >
          </div>
        </div>
      </div>
      <span class="emptyPlot" v-if="data.length < 2">{{
        data.length
          ? en
            ? "Collecting samples"
            : "正在积累样本"
          : en
            ? "No samples"
            : "暂无采样"
      }}</span>
    </div>
    <div v-if="!mini && data.length" class="axis">
      <span>{{ axisTime(data[0].timestamp) }}</span
      ><span>{{ en ? "Peak" : "上限" }} {{ fmt(top) }}</span
      ><span>{{ axisTime(data.at(-1).timestamp) }}</span>
    </div>
  </section>
</template>
