<script setup>
import { ref, computed, watch } from "vue";
import {
  numeric,
  clock,
  linkSeries,
  pingColor,
  pingText,
  lossColor,
  lossText,
} from "./metrics.js";
import { traceWindow, windows } from "./windows.js";
import Roll from "./Roll.vue";
const props = defineProps({
  s: Object,
  field: String,
  en: Boolean,
  netName: Function,
  showHeat: Boolean,
  detail: Boolean,
  stats: Object,
  hours: Number,
  active: String,
});
const emit = defineEmits(["choose", "range"]);
const tr = (zh, en) => (props.en ? en : zh);
const ping = computed(() => props.field === "ping");
const title = computed(() =>
  ping.value ? tr("线路延迟", "Latency") : tr("丢包率", "Loss"),
);
const visible = computed(() => props.detail || props.showHeat);
const period = ref(6),
  inspect = ref(null);
watch(
  () => props.hours,
  (h) => {
    if (windows.includes(h)) period.value = h;
  },
  { immediate: true },
);
function select(h) {
  period.value = h;
  inspect.value = null;
  emit("range", h);
}
const color = (v) => (ping.value ? pingColor(v) : lossColor(v));
const fmt = (v) =>
  v === null
    ? tr("超时", "Timeout")
    : ping.value
      ? pingText(v).replace(" ms", "")
      : lossText(v);
const stat = (k, h) => props.stats?.[h]?.[props.field]?.[k];
const history = computed(() => traceWindow(props.stats?.[period.value], props.field));
const lines = computed(() =>
  linkSeries(props.s, props.field).map((l) => ({
    ...l,
    samples: history.value[l.k]?.samples || [],
  })),
);
const peak = computed(() =>
  Math.max(
    1,
    ...lines.value.flatMap((l) => l.samples.map((b) => b.v)).filter(numeric),
  ),
);
// Zero loss keeps a visible base line, so it never looks like a missing sample.
const lossHeight = (v) => (v ? 24 + (76 * v) / peak.value : 16) + "%";
function pick(l, i) {
  if (l.samples.length)
    inspect.value = { k: l.k, i: Math.max(0, Math.min(l.samples.length - 1, i)) };
}
function move(e, l) {
  const r = e.currentTarget.getBoundingClientRect();
  pick(l, Math.floor((l.samples.length * (e.clientX - r.left)) / r.width));
}
const selected = (l) =>
  inspect.value?.k === l.k ? l.samples[inspect.value.i] : null;
const time = (t) =>
  `${new Date(t).getMonth() + 1}/${new Date(t).getDate()} ${clock(t).slice(0, 5)}`;
// What the history covers. Narrow cards drop the source and keep the count.
const coverage = computed(() => {
  if (props.stats?.error)
    return { text: tr("历史读取失败", "History unavailable") };
  if (!props.stats?.[period.value])
    return { text: tr("读取历史中…", "Loading…") };
  if (!lines.value.length) return null;
  const bins = lines.value.map((l) => stat(l.k, period.value)?.coverage || 0);
  const min = Math.min(...bins),
    max = Math.max(...bins);
  const n = min === max ? min : `${min}–${max}`;
  if (min === 24 && !(period.value === 48 && props.stats.local)) return null;
  const source = props.stats.persisted
    ? tr("本机", "Local")
    : tr("覆盖", "Coverage");
  return {
    source,
    text: `${n}/24`,
    hint:
      props.stats.locked && period.value === 48
        ? tr(
            "远端 48h 需登录，使用本地公开采样",
            "48h requires sign-in. Using local readings.",
          )
        : tr(
            `${source} · ${n}/24 时段有采样`,
            `${source} · ${n}/24 periods have samples`,
          ),
  };
});
</script>
<template>
  <section
    class="metricPanel"
    :class="[field, { picker: detail }]"
    :data-metric="field"
    :data-hours="period"
    :aria-label="title"
    @click.stop
  >
    <div class="metricTitle">
      <h4>{{ title }}<small v-if="ping">ms</small></h4>
      <small
        v-if="visible && coverage"
        class="coverage"
        :title="coverage.hint"
        ><span v-if="coverage.source">{{ coverage.source }}</span
        >{{ coverage.text }}</small
      >
      <button
        v-if="detail"
        class="chip"
        :aria-pressed="!active"
        @click="emit('choose', '')"
      >
        {{ tr("全部线路", "All") }}
      </button>
      <button
        v-if="visible"
        class="chip periodToggle"
        :title="
          tr(
            `切换到 ${period === 6 ? 48 : 6} 小时历史`,
            `Switch to ${period === 6 ? 48 : 6}h history`,
          )
        "
        :aria-label="`${title} ${period}h · ${tr('切换时段', 'Switch period')}`"
        @click="select(period === 6 ? 48 : 6)"
      >
        <Roll :text="period + 'h'" /><span aria-hidden="true">⇄</span>
      </button>
    </div>
    <div
      v-for="l in lines"
      :key="l.k"
      :data-line="l.k"
      class="metricLine"
      :class="[
        'm' + l.level,
        {
          picked: active === l.k,
          impaired: !ping && s.online && s.signal.carriers.includes(l.k),
        },
      ]"
    >
      <button
        class="routeLabel"
        :aria-pressed="detail ? active === l.k : undefined"
        :title="netName(l.k)"
        @click="emit('choose', l.k, period)"
      >
        {{ netName(l.k) }}
      </button>
      <button
        v-if="visible"
        class="trace"
        :style="{ '--n': l.samples.length }"
        :aria-label="`${title} · ${netName(l.k)} · ${period}h ${tr('历史', 'history')}`"
        @pointermove="move($event, l)"
        @pointerdown="move($event, l)"
        @pointerleave="inspect = null"
        @focus="!selected(l) && pick(l, l.samples.length - 1)"
        @blur="inspect = null"
        @keydown.left.prevent="pick(l, (inspect?.i ?? l.samples.length - 1) - 1)"
        @keydown.right.prevent="pick(l, (inspect?.i ?? l.samples.length - 1) + 1)"
        @click="!$event.detail && emit('choose', l.k, period)"
      >
        <i
          v-for="(b, i) in l.samples"
          :key="period + '-' + i"
          class="cell"
          :class="{
            valid: numeric(b.v),
            timeout: b.timeout && !numeric(b.v),
            mixed: b.timeout && numeric(b.v),
            here: selected(l) === b,
          }"
          :style="{
            '--i': i,
            '--h': ping || !numeric(b.v) ? null : lossHeight(b.v),
            '--c': ping || !numeric(b.v) ? null : color(b.v),
          }"
          aria-hidden="true"
        ></i>
        <span v-if="selected(l)" class="metricTip"
          >{{ time(selected(l).ts) }} ·
          <strong :style="{ color: color(selected(l).v) }"
            >{{ fmt(selected(l).v)
            }}{{ ping && numeric(selected(l).v) ? " ms" : "" }}</strong
          ><br />{{ selected(l).n }} {{ tr("有效", "valid") }} ·
          {{ selected(l).timeout }} {{ tr("超时", "timeouts") }}</span
        >
      </button>
      <b class="lineValue" :style="{ color: color(l.value) }"
        ><Roll :text="fmt(l.value)" :value="l.value ?? undefined"
      /></b>
    </div>
  </section>
</template>
<style>
.connections,
.detailMetrics {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0 26px;
}
.connections > * + *,
.detailMetrics > * + * {
  position: relative;
}
/* A groove milled between the two gauges. */
.connections > * + *::before,
.detailMetrics > * + *::before {
  content: "";
  position: absolute;
  left: -13px;
  top: 2px;
  bottom: 2px;
  width: 1px;
  background: var(--groove);
  box-shadow: 1px 0 0 var(--lip);
}
/* Every line shares the same three columns, so the traces start together. */
.metricPanel {
  display: grid;
  grid-template-columns: minmax(28px, max-content) minmax(0, 1fr) 46px;
  column-gap: 8px;
  align-content: start;
  min-width: 0;
}
.metricTitle,
.metricLine {
  grid-column: 1 / -1;
}
.metricTitle {
  display: flex;
  align-items: center;
  gap: 6px;
  min-height: 26px;
  margin-bottom: 3px;
}
.metricTitle h4 {
  margin-right: auto;
  font-size: 13px;
  white-space: nowrap;
}
.metricTitle h4 small {
  margin-left: 4px;
  color: var(--soft);
  font-weight: 500;
}
.coverage {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 11px;
  color: var(--soft);
}
.coverage span {
  margin-right: 0.3em;
}
.chip {
  flex: none;
  min-height: 24px;
  padding: 0 8px;
  gap: 3px;
  border-radius: 7px;
  font-size: 12px;
  color: var(--soft);
  box-shadow: inset 0 0 0 0.75px var(--line);
  transition:
    color 0.25s,
    background 0.25s;
}
.chip:hover {
  color: var(--ink);
  background: var(--slot);
}
.chip[aria-pressed="true"] {
  color: var(--accent);
}
.periodToggle span[aria-hidden] {
  transition: rotate 0.4s var(--spring);
}
.periodToggle:hover > span[aria-hidden]:last-child {
  rotate: 180deg;
}
.metricLine {
  display: grid;
  grid-template-columns: subgrid;
  align-items: center;
  min-height: 24px;
  border-radius: 6px;
  transition: background 0.2s;
}
.metricLine:hover,
.metricLine.picked {
  background: var(--slot);
}
.metricLine:focus-within,
.metricLine:hover {
  position: relative;
  z-index: 3;
}
.routeLabel {
  display: block;
  max-width: 66px;
  min-height: 24px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  text-align: left;
  font-size: 12px;
  color: var(--soft);
}
.impaired .routeLabel {
  color: var(--signal);
  font-weight: 700;
}
.lineValue {
  text-align: right;
  font-size: 15px;
  white-space: nowrap;
  transition: color 0.3s;
}
.trace {
  position: relative;
  display: flex;
  align-items: flex-end;
  gap: 1.5px;
  width: 100%;
  height: 24px;
  padding: 5px 0;
  cursor: crosshair;
  touch-action: pan-y;
}
.trace:active {
  transform: none;
}
.cell {
  flex: 1;
  min-width: 0;
  max-width: 22px;
  height: 100%;
  border-radius: 1.5px;
  box-shadow: inset 0 0 0 1px var(--line);
  transform-origin: bottom;
  transition:
    height 0.5s var(--spring),
    background 0.3s,
    transform 0.2s;
}
/* Whole pixels, or some cells come out thicker than their neighbours. */
@supports (width: round(1.5px, 1px)) {
  .trace.trace {
    gap: 0;
    justify-content: space-between;
  }
  .cell {
    flex: 0 1 auto;
    width: max(
      2px,
      round((100% - (var(--n) - 1) * var(--cell-gap, 1.5px)) / var(--n), 1px)
    );
  }
  .picker .trace {
    --cell-gap: 3px;
  }
}
.app:not(.quiet) .cell {
  animation: cellIn 0.42s calc(var(--i) * 13ms) backwards var(--ease);
}
@keyframes cellIn {
  from {
    opacity: 0;
    transform: scaleY(0.1);
  }
}
/* A response is a square: it happened or it did not. Loss is a height. */
.ping .trace {
  align-items: center;
}
.ping .cell {
  height: 8px;
}
.picker.ping .cell {
  height: 15px;
}
.cell.valid {
  background: color-mix(in srgb, var(--rtt-low) 82%, var(--plate));
  box-shadow: none;
}
.cell.timeout,
.ping .cell.mixed {
  background: var(--rtt-high);
  box-shadow: none;
}
.loss .cell.valid {
  height: var(--h);
  background: var(--c);
}
.loss .cell.mixed {
  box-shadow: 0 -3px 0 -1px var(--rtt-high);
}
.loss .cell.timeout {
  background: repeating-linear-gradient(
    var(--rtt-high) 0 2px,
    transparent 2px 4px
  );
}
.cell.here {
  outline: 1.5px solid var(--ink);
  outline-offset: 1px;
}
.metricTip {
  position: absolute;
  bottom: calc(100% - 1px);
  left: 50%;
  translate: -50%;
  padding: 6px 9px;
  border-radius: 8px;
  color: var(--ink);
  background: var(--float);
  box-shadow: var(--floating);
  font-size: 12px;
  line-height: 1.5;
  white-space: nowrap;
  pointer-events: none;
  z-index: 4;
}
.picker .metricTitle h4,
.picker .routeLabel {
  font-size: 13px;
}
.picker.metricPanel {
  grid-template-columns: minmax(36px, max-content) minmax(0, 1fr) 58px;
  column-gap: 12px;
}
.picker .metricLine {
  min-height: 32px;
}
.picker .trace {
  gap: 3px;
}
.picker .routeLabel {
  max-width: 120px;
}
.picker .trace {
  height: 32px;
}
.picker .lineValue {
  font-size: 20px;
}
@container unit (max-width: 385px) {
  .metricPanel {
    grid-template-columns: minmax(26px, max-content) minmax(0, 1fr) 41px;
    column-gap: 6px;
  }
  .routeLabel {
    max-width: 48px;
  }
  .trace {
    gap: 1px;
  }
  .coverage span {
    display: none;
  }
  .metricTitle {
    gap: 4px;
  }
  .metricTitle h4 {
    font-size: 12px;
    letter-spacing: -0.01em;
  }
  .metricTitle .chip {
    padding: 0 6px;
  }
}
@media (max-width: 560px) {
  .detailMetrics.plate {
    grid-template-columns: 1fr;
    gap: 18px;
  }
  .detailMetrics > * + *::before {
    display: none;
  }
}
</style>
