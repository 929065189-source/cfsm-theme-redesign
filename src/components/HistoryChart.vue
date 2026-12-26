<template>
  <div class="chart-card glass" :class="{ full }">
    <div class="chart-head">
      <div class="chart-title">{{ title }}</div>
      <div class="chart-legend">
        <button
          v-for="se in series"
          :key="se.key"
          class="legend-btn"
          :class="{ dimmed: hiddenMap[se.key] }"
          :data-toggle-series="se.key"
          type="button"
          @click="toggleSeries(se.key)"
        >
          <span class="ping-dot" :style="{ background: se.color }"></span>
          <span>{{ se.label }}</span>
        </button>
      </div>
    </div>

    <div v-if="!rows.length" style="padding:32px 12px;text-align:center;color:var(--text-muted);font-size:12.5px;">
      {{ t('noHistoryData') }}
    </div>

    <div
      v-else
      ref="wrapRef"
      class="chart-canvas-wrap"
      @mousemove="onPointerMove"
      @mouseleave="hoverIdx = -1"
    >
      <svg class="chart-svg" :viewBox="`0 0 ${W} ${H}`" preserveAspectRatio="none">
        <g v-for="g in yGrid" :key="g.y">
          <line :x1="PAD_L" :y1="g.y" :x2="W - PAD_R" :y2="g.y" stroke="var(--border-hairline)" stroke-dasharray="3 4" />
          <text :x="PAD_L - 6" :y="g.y + 3" text-anchor="end" fill="var(--text-muted)" font-size="12" class="mono">
            {{ g.label }}
          </text>
        </g>

        <g v-for="(gap, idx) in chartGeom.gaps" :key="`g-${idx}`">
          <line
            :x1="gap.x"
            :y1="PAD_T"
            :x2="gap.x"
            :y2="H - PAD_B"
            stroke="var(--danger)"
            stroke-width="1"
            stroke-dasharray="2 2"
            opacity="0.52"
          />
          <circle :cx="gap.x" :cy="H - PAD_B - 5" r="2.8" fill="var(--danger)" />
        </g>

        <path
          v-for="line in chartGeom.lines"
          :key="line.key"
          :d="line.d"
          fill="none"
          :stroke="line.color"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
        />

        <line
          v-if="hoverIdx >= 0"
          :x1="hoverX"
          :y1="PAD_T"
          :x2="hoverX"
          :y2="H - PAD_B"
          stroke="var(--accent)"
          stroke-width="1.2"
          stroke-dasharray="3 3"
          opacity="0.9"
        />

        <text :x="PAD_L" :y="H - 6" fill="var(--text-muted)" font-size="12" class="mono">{{ timeLabels.first }}</text>
        <text :x="PAD_L + PLOT_W / 2" :y="H - 6" text-anchor="middle" fill="var(--text-muted)" font-size="12" class="mono">{{ timeLabels.mid }}</text>
        <text :x="W - PAD_R" :y="H - 6" text-anchor="end" fill="var(--text-muted)" font-size="12" class="mono">{{ timeLabels.last }}</text>
      </svg>

      <div v-if="hoverIdx >= 0 && hoverRow" class="chart-tooltip mono">
        <div style="font-weight:700;color:var(--text-muted);">{{ formatTs(hoverRow.ts) }}</div>
        <div v-for="se in visibleSeries" :key="se.key" class="tt-row">
          <span :style="{ color: se.color }">{{ se.label }}</span>
          <strong v-if="hoverRow[se.key] === null" class="timeout-text">{{ t('timeout') }}</strong>
          <strong v-else-if="typeof hoverRow[se.key] === 'number'">
            {{ hoverRow[se.key].toFixed(1) }} {{ se.unit || unit }}
          </strong>
          <strong v-else style="color:var(--text-muted);">--</strong>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, reactive, ref } from 'vue';
import { useI18n } from '../composables/useI18n.js';

const props = defineProps({
  title: { type: String, required: true },
  rows: { type: Array, default: () => [] },
  series: { type: Array, default: () => [] },
  unit: { type: String, default: '' },
  full: { type: Boolean, default: false },
  fixedMax: { type: Number, default: 0 }
});

const { t } = useI18n();
const W = 540;
const H = 195;
const PAD_L = 44;
const PAD_R = 12;
const PAD_T = 14;
const PAD_B = 26;
const PLOT_W = W - PAD_L - PAD_R;
const PLOT_H = H - PAD_T - PAD_B;

const wrapRef = ref(null);
const hoverIdx = ref(-1);
const hiddenMap = reactive({});

function toggleSeries(key) {
  hiddenMap[key] = !hiddenMap[key];
}

const visibleSeries = computed(() => props.series.filter((se) => !hiddenMap[se.key]));

const scaleMax = computed(() => {
  if (props.fixedMax > 0) return props.fixedMax;
  let max = 0;
  for (const r of props.rows) {
    for (const se of visibleSeries.value) {
      const v = r?.[se.key];
      if (typeof v === 'number' && Number.isFinite(v) && v > max) {
        max = v;
      }
    }
  }
  return max > 0 ? max * 1.15 : 100;
});

const yGrid = computed(() => {
  const max = scaleMax.value;
  const out = [];
  for (let i = 0; i <= 4; i++) {
    const y = PAD_T + (i / 4) * PLOT_H;
    const val = max - (i / 4) * max;
    out.push({
      y,
      label: val >= 100 ? String(Math.round(val)) : val.toFixed(1)
    });
  }
  return out;
});

const chartGeom = computed(() => {
  const rows = props.rows;
  const max = Math.max(1, scaleMax.value);
  const lines = [];
  const gaps = [];

  for (const se of visibleSeries.value) {
    let d = '';
    let pen = false;
    rows.forEach((r, idx) => {
      const v = r?.[se.key];
      const x = PAD_L + (idx / Math.max(1, rows.length - 1)) * PLOT_W;
      if (v === null) {
        pen = false;
        gaps.push({ x: x.toFixed(1) });
        return;
      }
      if (v === false || typeof v !== 'number' || !Number.isFinite(v)) {
        pen = false;
        return;
      }
      const clamped = Math.max(0, Math.min(max, v));
      const y = PAD_T + PLOT_H - (clamped / max) * PLOT_H;
      d += `${pen ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)} `;
      pen = true;
    });
    if (d) {
      lines.push({ key: se.key, d, color: se.color });
    }
  }
  return { lines, gaps };
});

function formatTs(ts) {
  if (!ts) return '--';
  const d = new Date(Number(ts));
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

function formatAxisTs(ts) {
  if (!ts) return '';
  const d = new Date(Number(ts));
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

const timeLabels = computed(() => {
  const rows = props.rows;
  if (!rows.length) return { first: '', mid: '', last: '' };
  return {
    first: formatAxisTs(rows[0]?.ts),
    mid: formatAxisTs(rows[Math.floor(rows.length / 2)]?.ts),
    last: formatAxisTs(rows[rows.length - 1]?.ts)
  };
});

const hoverRow = computed(() => (hoverIdx.value >= 0 ? props.rows[hoverIdx.value] : null));
const hoverX = computed(() => {
  if (hoverIdx.value < 0 || props.rows.length <= 1) return PAD_L;
  return PAD_L + (hoverIdx.value / (props.rows.length - 1)) * PLOT_W;
});

function onPointerMove(e) {
  const el = wrapRef.value;
  if (!el || !props.rows.length) return;
  const rect = el.getBoundingClientRect();
  const rel = (e.clientX - rect.left) / Math.max(1, rect.width);
  const ratio = Math.max(0, Math.min(1, (rel * W - PAD_L) / PLOT_W));
  hoverIdx.value = Math.round(ratio * Math.max(0, props.rows.length - 1));
}
</script>
