<script setup>
import { ref, computed, watch } from "vue";
import { Activity, ChartColumn } from "lucide-vue-next";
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
const x = (i) => 5 + i * 10;
const y = (v) => 18 - (15 * v) / peak.value;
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
const localLabel = computed(() => {
  if (props.stats?.error) return tr("历史读取失败", "History unavailable");
  if (!props.stats?.[period.value]) return tr("读取历史中…", "Loading…");
  if (!lines.value.length) return "";
  const bins = lines.value.map((l) => stat(l.k, period.value)?.coverage || 0);
  const min = Math.min(...bins),
    max = Math.max(...bins);
  const n = min === max ? min : `${min}–${max}`;
  if (min === 24 && !(period.value === 48 && props.stats.local)) return "";
  const source = props.stats.persisted
    ? tr("本机", "Local")
    : tr("覆盖", "Coverage");
  return `${source} · ${n}/24 ${tr("时段", "bins")}`;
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
      <component :is="ping ? Activity : ChartColumn" />{{ title
      }}<small v-if="ping">ms</small>
      <button
        v-if="detail"
        :class="{ chosen: !active }"
        @click="emit('choose', '')"
      >
        {{ tr("全部线路", "All") }}
      </button>
      <button
        v-if="visible"
        class="periodToggle"
        :title="
          tr(
            `切换到 ${period === 6 ? 48 : 6} 小时历史`,
            `Switch to ${period === 6 ? 48 : 6}h history`,
          )
        "
        :aria-label="`${title} ${period}h · ${tr('切换时段', 'Switch period')}`"
        @click="select(period === 6 ? 48 : 6)"
      >
        {{ period }}h<span aria-hidden="true">⇄</span>
      </button>
    </div>
    <div class="metricRows">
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
          <span>{{ netName(l.k) }}</span>
          <b :style="{ color: color(l.value) }">{{ fmt(l.value) }}</b>
        </button>
        <button
          class="trace"
          v-if="visible"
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
          <template v-if="ping">
            <i
              v-for="(b, i) in l.samples"
              :key="i"
              class="latencyCell"
              :class="{ valid: numeric(b.v), timeout: b.timeout, here: selected(l) === b }"
              aria-hidden="true"
            ></i>
          </template>
          <svg
            v-else
            :viewBox="`0.8 0 ${Math.max(1, l.samples.length) * 10 - 1.6} 22`"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <path :d="`M0 18H${Math.max(1, l.samples.length) * 10}`" stroke="var(--line)" stroke-dasharray="4 3" />
            <g v-for="(b, i) in l.samples" :key="i">
              <rect
                v-if="selected(l) === b"
                :x="x(i) - 5"
                width="10"
                height="22"
                fill="var(--ink)"
                opacity=".14"
              />
              <rect
                v-if="!numeric(b.v) && !b.timeout"
                :x="x(i) - 4.2"
                y="14" width="8.4" height="5" rx="1.4"
                fill="none" stroke="var(--line)" vector-effect="non-scaling-stroke"
              />
              <path
                v-if="b.timeout"
                :d="`M${x(i)} 2v17`"
                stroke="var(--timeout)"
                stroke-width="2"
                stroke-dasharray="3 2"
              />
              <rect
                v-if="numeric(b.v)"
                :x="x(i) - 4.2"
                :y="b.v ? y(b.v) - 2 : 16"
                width="8.4"
                :height="b.v ? 21 - y(b.v) : 3"
                rx="1.6"
                :fill="color(b.v)"
              />
            </g>
          </svg>
          <span class="metricTip" v-if="selected(l)"
            >{{ time(selected(l).ts) }} ·
            <strong :style="{ color: color(selected(l).v) }"
              >{{ fmt(selected(l).v)
              }}{{ ping && numeric(selected(l).v) ? " ms" : "" }}</strong
            ><br />{{ selected(l).n }} {{ tr("有效", "valid") }} ·
            {{ selected(l).timeout }} {{ tr("超时", "timeouts") }}</span
          >
        </button>
      </div>
    </div>
    <small
      class="coverage"
      v-if="visible && localLabel"
      :title="
        period === 48 && stats?.locked
          ? tr(
              '远端 48h 需登录，使用本地公开采样',
              '48h requires sign-in. Using local readings.',
            )
          : ''
      "
      >{{ localLabel }}</small
    >
  </section>
</template>
<style>
.unit .connections,
.detailMetrics {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 9px;
  align-content: start;
  min-width: 0;
}
.metricPanel {
  --chart: var(--ocean-blue);
  min-width: 0;
  border-radius: 12px;
  padding: 8px 9px;
  background: color-mix(in srgb, var(--chart) 4%, var(--panel));
  border: 1px solid color-mix(in srgb, var(--chart) 13%, var(--panel));
  container-type: inline-size;
}
.metricPanel.loss {
  --chart: var(--green);
}
.metricTitle {
  display: flex;
  align-items: center;
  gap: 5px;
  font-size: 12px;
  font-weight: 650;
  min-height: 20px;
  margin-bottom: 4px;
  flex-wrap: wrap;
}
.metricTitle svg {
  color: var(--chart);
}
.metricTitle small,
.metricTitle button,
.metricPanel .coverage {
  font-size: 10px;
  color: var(--soft);
  font-weight: 500;
}
.metricTitle button {
  margin-left: auto;
  border-radius: 6px;
  padding: 4px;
}
.metricTitle button + button {
  margin-left: 0;
}
.metricPanel .periodToggle {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 3px;
  min-height: 23px;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
  transition: background 0.18s;
}
.metricPanel .periodToggle:hover,
.metricPanel .periodToggle:focus-visible {
  background: color-mix(in srgb, var(--chart) 21%, transparent);
}
.metricTitle .periodToggle {
  padding: 3px 7px;
  background: color-mix(in srgb, var(--chart) 12%, transparent);
  color: var(--chart);
  font-weight: 700;
}
.metricLine {
  border-radius: 6px;
  padding-top: 2px;
  position: relative;
}
.metricLine:hover,
.metricLine.picked {
  background: color-mix(in srgb, var(--chart) 12%, transparent);
}
.metricLine:focus-within,
.metricLine:hover {
  z-index: 3;
}
.metricPanel .routeLabel {
  display: flex;
  justify-content: space-between;
  width: 100%;
  min-height: 19px;
  font-size: 11px;
  font-variant-numeric: tabular-nums;
  padding: 0;
}
.metricPanel .routeLabel span {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.metricLine b {
  font-size: inherit;
  font-weight: 700;
  white-space: nowrap;
  letter-spacing: -0.02em;
}
.metricPanel .trace {
  display: block;
  position: relative;
  height: 16px;
  width: 100%;
  cursor: crosshair;
  touch-action: pan-y;
  padding: 0;
}
.trace svg {
  display: block;
  width: 100%;
  height: 100%;
  overflow: visible;
}
.metricPanel.ping .trace {
  display: grid;
  grid-auto-flow: column;
  grid-auto-columns: minmax(0, 1fr);
  gap: clamp(1px, 0.65cqi, 3px);
  grid-template-rows: 100%;
  place-items: center;
}
.latencyCell {
  width: 100%;
  aspect-ratio: 1;
  max-height: 12px;
  border-radius: 1.5px;
  background: transparent;
  transition: filter 0.2s;
}
.tableMode .latencyCell {
  max-height: 9px;
}
.latencyCell:not(.valid):not(.timeout) {
  box-shadow: inset 0 0 0 1px var(--line);
}
.latencyCell.valid {
  background: var(--rtt-low);
}
.latencyCell.timeout {
  background: var(--rtt-high);
}
.latencyCell.here {
  outline: 1px solid var(--ink);
  filter: brightness(0.85);
}
.metricTip {
  position: absolute;
  bottom: 100%;
  left: 50%;
  transform: translateX(-50%);
  border-radius: 7px;
  padding: 5px 7px;
  color: var(--ink);
  background: var(--panel);
  border: 1px solid var(--line);
  box-shadow: 0 4px 14px #102a4226;
  font-size: 10px;
  white-space: nowrap;
  pointer-events: none;
  z-index: 4;
}
.metricPanel .coverage {
  display: block;
  text-align: right;
  margin-top: 4px;
}
.detailMetrics {
  margin-bottom: 14px;
}
.metricPanel.picker {
  padding: 12px 15px;
}
.picker .trace {
  height: 23px;
}
.picker .routeLabel,
.picker .metricTitle {
  font-size: 13px;
}
.picker .metricTitle button {
  font-size: 12px;
}
.tableMode .connections {
  grid-template-columns: 1fr;
  gap: 5px;
}
.tableMode .metricPanel {
  padding: 5px 8px;
}
.tableMode .trace {
  height: 11px;
}
@container (max-width:185px) {
  .metricPanel .routeLabel {
    font-size: 10px;
  }
  .metricTitle {
    font-size: 11px;
  }
  .metricTitle svg {
    display: none;
  }
  .metricLine b {
    letter-spacing: -0.055em;
  }
}
@container (max-width:365px) {
  .unit .connections {
    gap: 6px;
  }
  .unit .metricPanel {
    padding: 6px;
  }
}
@container (max-width:325px) {
  .unit .connections {
    grid-template-columns: 1fr;
  }
}
@media (max-width: 740px) {
  .detailMetrics {
    gap: 7px;
  }
  .metricPanel.picker {
    padding: 8px;
  }
  .picker .metricTitle button {
    font-size: 10px;
  }
}
@media (max-width: 395px) {
  .detailMetrics {
    grid-template-columns: 1fr;
  }
}
</style>
