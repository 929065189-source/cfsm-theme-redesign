<template>
  <div
    v-if="showMatrix"
    class="v3-health-matrix"
    :class="{ 'is-expanded': effectiveHours >= 24, 'is-detail-mode': isDetailMode }"
    data-health-matrix="3-lane"
    :data-health-hours="effectiveHours"
    @click.stop
  >
    <div class="v3-health-head">
      <div class="v3-health-title-group">
        <span class="v3-health-title">{{ headerTitle }}</span>
        <span v-if="loading48h" class="v3-health-loading">{{ t('healthLoading') }}</span>
      </div>

      <div class="v3-health-controls">
        <span v-if="hoveredTip" class="v3-health-tip num" :class="hoveredTip.statusClass">
          {{ hoveredTip.text }}
        </span>
        <span v-else class="v3-health-range num">{{ headerRange }}</span>

        <div
          v-if="showToggle"
          class="v3-health-toggle"
          role="group"
          aria-label="Health window"
          @click.stop
        >
          <button
            type="button"
            class="v3-health-toggle-btn"
            :class="{ active: selectedMode === '2h' }"
            data-health-toggle="2h"
            @click.stop="selectMode('2h')"
          >
            2h
          </button>
          <button
            type="button"
            class="v3-health-toggle-btn"
            :class="{ active: selectedMode === '48h' }"
            :disabled="loading48h"
            data-health-toggle="48h"
            @click.stop="selectMode('48h')"
          >
            48h
          </button>
        </div>
      </div>
    </div>

    <!-- Public 24h Cap Notice (shown gracefully when 48h returns 401) -->
    <div v-if="isPublicCap && selectedMode === '48h' && !isDetailMode" class="v3-health-cap-bar" data-health-public-cap="true">
      <span class="v3-health-cap-pill">{{ t('healthPublicCap24h') }}</span>
      <a
        :href="adminUrl"
        target="_blank"
        rel="noopener noreferrer"
        class="v3-health-unlock-link"
        @click.stop
      >
        {{ t('healthUnlock48h') }}
      </a>
    </div>

    <div class="v3-health-lanes">
      <div
        v-for="lane in lanes"
        :key="lane.key"
        class="v3-health-lane"
        :data-lane-key="lane.key"
      >
        <span class="v3-lane-label">{{ lane.shortName }}</span>

        <div
          class="v3-lane-cells"
          :class="{ 'is-dense-48': lane.cells.length >= 40 }"
          role="list"
          :aria-label="`${lane.name} ${effectiveHours}h health`"
        >
          <button
            v-for="(cell, idx) in lane.cells"
            :key="idx"
            type="button"
            class="v3-health-cell"
            :class="`is-${cell.level}`"
            :title="cell.tipText"
            @mouseenter="activeHover = { laneKey: lane.key, idx, text: cell.tipText, statusClass: cell.statusClass }"
            @focus="activeHover = { laneKey: lane.key, idx, text: cell.tipText, statusClass: cell.statusClass }"
            @mouseleave="clearHover(lane.key, idx)"
            @blur="clearHover(lane.key, idx)"
            @click.stop="activeHover = { laneKey: lane.key, idx, text: cell.tipText, statusClass: cell.statusClass }"
          />
        </div>

        <span class="v3-lane-summary num" :class="lane.summaryClass">
          {{ lane.summaryText }}
        </span>
      </div>
    </div>
  </div>
</template>

<script>
// Module-level 5-minute in-memory cache for per-card on-demand 48h/24h history fetches
const HISTORY_CACHE_TTL_MS = 5 * 60 * 1000;
const historyCache = new Map();
</script>

<script setup>
import { computed, ref, watch } from 'vue';
import { useI18n } from '../composables/useI18n.js';
import { apiGetHistoryAll } from '../services/api.js';
import { getAdminUrl } from '../services/apiBase.js';
import { getJwtToken } from '../services/http.js';
import { configState } from '../stores/configStore.js';

const props = defineProps({
  pingWindow: { type: Array, default: () => [] },
  lossWindow: { type: Array, default: () => [] },
  activeKeys: { type: Array, default: () => ['ct', 'cu', 'cm'] },
  lineNames: { type: Object, default: () => ({}) },
  serverId: { type: String, default: '' },
  sourceBase: { type: String, default: '' },
  historyRows: { type: Array, default: null },
  historyHours: { type: Number, default: 0 },
});

const { lang, t } = useI18n();
const activeHover = ref(null);
const selectedMode = ref('2h');
const loading48h = ref(false);
const fetchedRows = ref(null);
const fetchedHours = ref(0);
const isPublicCap = ref(false);

const adminUrl = computed(() => getAdminUrl());
const isDetailMode = computed(() => Array.isArray(props.historyRows));
const backendWindowHours = computed(() => {
  const h = Number(configState.raw?.latency_window?.hours || 0);
  return Number.isFinite(h) && h > 0 ? h : 2;
});

const showToggle = computed(
  () => !isDetailMode.value && Boolean(props.serverId) && backendWindowHours.value < 48
);

const effectiveHours = computed(() => {
  if (isDetailMode.value) {
    return props.historyHours > 0 ? props.historyHours : 1;
  }
  if (backendWindowHours.value >= 48) return backendWindowHours.value;
  if (selectedMode.value === '48h' && fetchedHours.value > 0) return fetchedHours.value;
  return backendWindowHours.value || 2;
});

function formatHoursLabel(h) {
  if (h < 1) return `${Math.round(h * 60)}m`;
  if (h >= 24 && h % 24 === 0 && h > 48) return `${h / 24}d`;
  return `${h}h`;
}

const headerTitle = computed(() => {
  const h = effectiveHours.value;
  if (h === 2) return t('healthTimelineTitle');
  if (h < 1) return t('healthTimelineTitleHours', { h: formatHoursLabel(h) }).replace(/小时|h/i, '');
  return t('healthTimelineTitleHours', { h });
});

const headerRange = computed(() => {
  const h = effectiveHours.value;
  if (h === 2) return t('healthTimelineRange');
  if (h < 1) {
    const mins = Math.round(h * 60);
    return lang.value === 'en' ? `${mins}m ago → Now` : `${mins}m前 → 现在`;
  }
  return t('healthTimelineRangeHours', { h });
});

// Reset per-card toggle state if serverId changes
watch(
  () => props.serverId,
  () => {
    selectedMode.value = '2h';
    fetchedRows.value = null;
    fetchedHours.value = 0;
    isPublicCap.value = false;
    activeHover.value = null;
  }
);

function normalizeHistoryResponse(res) {
  if (Array.isArray(res)) return res;
  if (Array.isArray(res?.data)) return res.data;
  if (Array.isArray(res?.history)) return res.history;
  if (Array.isArray(res?.rows)) return res.rows;
  return [];
}

async function selectMode(mode) {
  activeHover.value = null;
  if (mode === '2h') {
    selectedMode.value = '2h';
    return;
  }
  if (!props.serverId) return;
  selectedMode.value = '48h';

  const cacheKey = `${props.sourceBase || ''}::${props.serverId}`;
  const cached = historyCache.get(cacheKey);
  if (cached && Date.now() - cached.ts < HISTORY_CACHE_TTL_MS) {
    fetchedRows.value = cached.rows;
    fetchedHours.value = cached.hours;
    isPublicCap.value = cached.isPublicCap;
    return;
  }

  loading48h.value = true;
  const hasAuth = Boolean(configState.authorized || getJwtToken());
  try {
    if (!hasAuth) {
      // Unauthenticated public visitor: fetch 24h directly (avoids wasted 401 request & console error)
      const res24 = await apiGetHistoryAll(props.sourceBase, props.serverId, 24);
      const rows = normalizeHistoryResponse(res24);
      fetchedRows.value = rows;
      fetchedHours.value = 24;
      isPublicCap.value = true;
      historyCache.set(cacheKey, { ts: Date.now(), rows, hours: 24, isPublicCap: true });
    } else {
      const res48 = await apiGetHistoryAll(props.sourceBase, props.serverId, 48);
      const rows = normalizeHistoryResponse(res48);
      fetchedRows.value = rows;
      fetchedHours.value = 48;
      isPublicCap.value = false;
      historyCache.set(cacheKey, { ts: Date.now(), rows, hours: 48, isPublicCap: false });
    }
  } catch (err) {
    if (hasAuth && err?.status === 401) {
      // Expired session fallback: silently fetch 24h without redirect
      try {
        const res24 = await apiGetHistoryAll(props.sourceBase, props.serverId, 24);
        const rows = normalizeHistoryResponse(res24);
        fetchedRows.value = rows;
        fetchedHours.value = 24;
        isPublicCap.value = true;
        historyCache.set(cacheKey, { ts: Date.now(), rows, hours: 24, isPublicCap: true });
      } catch {
        selectedMode.value = '2h';
      }
    } else {
      selectedMode.value = '2h';
    }
  } finally {
    loading48h.value = false;
  }
}

const ALLOWED_KEYS = ['ct', 'cu', 'cm', 'bd', 'node_1', 'node_2', 'node_3', 'node_4'];

const DEFAULT_NAMES = {
  ct: { zh: '电信', en: 'CT' },
  cu: { zh: '联通', en: 'CU' },
  cm: { zh: '移动', en: 'CM' },
  bd: { zh: '教育', en: 'EDU' },
  node_1: { zh: '线路1', en: 'L1' },
  node_2: { zh: '线路2', en: 'L2' },
  node_3: { zh: '线路3', en: 'L3' },
  node_4: { zh: '线路4', en: 'L4' },
};

function clearHover(laneKey, idx) {
  if (activeHover.value && activeHover.value.laneKey === laneKey && activeHover.value.idx === idx) {
    activeHover.value = null;
  }
}

const hoveredTip = computed(() => activeHover.value);

function getLineName(k) {
  if (props.lineNames && props.lineNames[k]) return String(props.lineNames[k]);
  const def = DEFAULT_NAMES[k];
  if (def) return lang.value === 'en' ? def.en : def.zh;
  return k.toUpperCase();
}

function classifyCell(pingVal, lossVal) {
  if (
    pingVal === null ||
    (typeof lossVal === 'number' && Number.isFinite(lossVal) && lossVal > 15)
  ) {
    return { level: 'danger', statusClass: 'status-danger' };
  }
  if (typeof lossVal === 'number' && Number.isFinite(lossVal) && lossVal > 0) {
    return { level: 'warn', statusClass: 'status-warn' };
  }
  return { level: 'good', statusClass: 'status-good' };
}

function pad2(n) {
  return String(n).padStart(2, '0');
}

function formatWindowLabel(startMs, endMs) {
  const s = new Date(startMs);
  const e = new Date(endMs);
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const yestStart = todayStart - 86400000;
  let dayPrefix = '';
  if (startMs >= todayStart) {
    dayPrefix = `${t('todayLabel')} `;
  } else if (startMs >= yestStart) {
    dayPrefix = `${t('yesterdayLabel')} `;
  } else {
    dayPrefix = `${pad2(s.getMonth() + 1)}-${pad2(s.getDate())} `;
  }
  return `${dayPrefix}${pad2(s.getHours())}:${pad2(s.getMinutes())}–${pad2(e.getHours())}:${pad2(e.getMinutes())}`;
}

function formatTip(name, pingVal, lossVal, timePrefix = '') {
  const pingStr = pingVal === null ? t('timeout') : `${Math.round(pingVal)}ms`;
  const lossStr =
    typeof lossVal === 'number' && Number.isFinite(lossVal)
      ? `${lossVal.toFixed(1)}%`
      : '—';
  const head = timePrefix ? `${timePrefix} · ${name}` : name;
  return `${head} · ${pingStr} · ${t('tooltipLoss')} ${lossStr}`;
}

function buildLanesFromHistoryRows(rows, hours) {
  const keys = props.activeKeys.filter((k) => ALLOWED_KEYS.includes(k));
  if (!keys.length || !Array.isArray(rows)) return [];

  const cellCount = hours >= 48 ? 48 : hours >= 24 ? 24 : 28;
  let maxTs = Date.now();
  for (const r of rows) {
    const rawTs = Number(r?.timestamp ?? r?.ts ?? 0);
    if (Number.isFinite(rawTs) && rawTs > 0) {
      const ms = rawTs < 1e12 ? rawTs * 1000 : rawTs;
      if (ms > maxTs) maxTs = ms;
    }
  }
  const totalMs = Math.max(1, hours) * 3600 * 1000;
  const startMs = maxTs - totalMs;
  const cellMs = totalMs / cellCount;

  const result = [];

  for (const k of keys) {
    const pingField = `ping_${k}`;
    const lossField = `loss_${k}`;
    const buckets = Array.from({ length: cellCount }, () => ({
      pingSum: 0,
      pingCnt: 0,
      maxLoss: -1,
      sawNull: false,
      sawValid: false,
    }));

    let hasAnySample = false;
    for (const r of rows) {
      const rawTs = Number(r?.timestamp ?? r?.ts ?? 0);
      if (!Number.isFinite(rawTs) || rawTs <= 0) continue;
      const ms = rawTs < 1e12 ? rawTs * 1000 : rawTs;
      if (ms < startMs || ms > maxTs + cellMs) continue;
      const idx = Math.max(0, Math.min(cellCount - 1, Math.floor((ms - startMs) / cellMs)));

      const rawP = r?.[pingField] ?? r?.[k];
      const rawL = r?.[lossField];
      if (rawP === false && (rawL === false || rawL === undefined)) continue;
      if (rawP === undefined && rawL === undefined) continue;

      hasAnySample = true;
      const b = buckets[idx];
      b.sawValid = true;
      if (typeof rawL === 'number' && Number.isFinite(rawL) && rawL > b.maxLoss) {
        b.maxLoss = rawL;
      }
      if (typeof rawP === 'number' && Number.isFinite(rawP)) {
        b.pingSum += rawP;
        b.pingCnt += 1;
      } else if (rawP === null) {
        b.sawNull = true;
      }
    }

    if (!hasAnySample && !isDetailMode.value) continue;

    const name = getLineName(k);
    const shortName = name.length > 4 ? name.slice(0, 4) : name;
    const cells = [];
    let validBuckets = 0;
    let healthyCount = 0;
    let dangerCount = 0;
    let warnCount = 0;
    let timeoutCount = 0;

    for (let c = 0; c < cellCount; c += 1) {
      const b = buckets[c];
      const bStart = startMs + c * cellMs;
      const bEnd = bStart + cellMs;
      const winLabel = formatWindowLabel(bStart, bEnd);

      if (!b.sawValid) {
        cells.push({
          level: 'empty',
          statusClass: 'status-muted',
          tipText: `${winLabel} · ${name} · ${t('healthNoSample')}`,
        });
        continue;
      }

      validBuckets += 1;
      const bucketPing = b.pingCnt > 0 ? b.pingSum / b.pingCnt : null;
      const bucketLoss = b.maxLoss >= 0 ? b.maxLoss : b.sawNull ? null : 0;
      const { level, statusClass } = classifyCell(bucketPing, bucketLoss);

      if (level === 'good') healthyCount += 1;
      else if (level === 'danger') dangerCount += 1;
      else if (level === 'warn') warnCount += 1;
      else timeoutCount += 1;

      cells.push({
        level,
        statusClass,
        tipText: formatTip(name, bucketPing, bucketLoss, winLabel),
      });
    }

    const healthPct = validBuckets > 0 ? Math.round((healthyCount / validBuckets) * 100) : null;
    let summaryClass = 'status-good';
    if (healthPct === null || timeoutCount === validBuckets) summaryClass = 'status-muted';
    else if (dangerCount > 0 || healthPct < 75) summaryClass = 'status-danger';
    else if (warnCount > 0 || healthPct < 95) summaryClass = 'status-warn';

    result.push({
      key: k,
      name,
      shortName,
      cells,
      summaryText: healthPct === null ? '—' : `${healthPct}%`,
      summaryClass,
    });
  }

  return result;
}

function buildLanesFromWindow(pts, losses, cellCount) {
  const totalLen = Math.max(pts.length, losses.length);
  if (totalLen < 2) return [];

  const keys = props.activeKeys.filter((k) => ALLOWED_KEYS.includes(k));
  if (!keys.length) return [];

  const result = [];

  for (const k of keys) {
    let hasAnySample = false;
    const rawSamples = [];
    for (let i = 0; i < totalLen; i += 1) {
      const pObj = pts[i];
      const lObj = losses[i];
      const rawP = pObj?.[k];
      const rawL = lObj?.[k] ?? pObj?.[`loss_${k}`];
      if (rawP === false && (rawL === false || rawL === undefined)) {
        rawSamples.push({ disabled: true, ping: null, loss: null });
        continue;
      }
      const pingVal = typeof rawP === 'number' && Number.isFinite(rawP) ? rawP : null;
      const lossVal = typeof rawL === 'number' && Number.isFinite(rawL) ? rawL : 0;
      if (rawP !== undefined || rawL !== undefined) hasAnySample = true;
      rawSamples.push({ disabled: false, ping: pingVal, loss: rawP === null && rawL === undefined ? null : lossVal });
    }
    if (!hasAnySample) continue;

    const name = getLineName(k);
    const shortName = name.length > 4 ? name.slice(0, 4) : name;

    const cells = [];
    let healthyCount = 0;
    let dangerCount = 0;
    let warnCount = 0;
    let timeoutCount = 0;

    for (let c = 0; c < cellCount; c += 1) {
      const start = Math.floor((c / cellCount) * totalLen);
      const end = Math.max(start + 1, Math.floor(((c + 1) / cellCount) * totalLen));

      let maxLoss = -1;
      let pingSum = 0;
      let pingCnt = 0;
      let sawNull = false;
      let sawValid = false;

      for (let j = start; j < Math.min(end, totalLen); j += 1) {
        const s = rawSamples[j];
        if (!s || s.disabled) continue;
        sawValid = true;
        if (typeof s.loss === 'number' && Number.isFinite(s.loss) && s.loss > maxLoss) {
          maxLoss = s.loss;
        }
        if (s.ping === null) {
          sawNull = true;
        } else {
          pingSum += s.ping;
          pingCnt += 1;
        }
      }

      const bucketPing = pingCnt > 0 ? pingSum / pingCnt : null;
      const bucketLoss = maxLoss >= 0 ? maxLoss : sawNull ? null : 0;
      const { level, statusClass } = sawValid
        ? classifyCell(bucketPing, bucketLoss)
        : { level: 'muted', statusClass: 'status-muted' };

      if (level === 'good') healthyCount += 1;
      else if (level === 'danger') dangerCount += 1;
      else if (level === 'warn') warnCount += 1;
      else timeoutCount += 1;

      cells.push({
        level,
        statusClass,
        tipText: formatTip(name, bucketPing, bucketLoss),
      });
    }

    const healthPct = Math.round((healthyCount / cellCount) * 100);
    let summaryClass = 'status-good';
    if (timeoutCount === cellCount) summaryClass = 'status-muted';
    else if (dangerCount > 0 || healthPct < 75) summaryClass = 'status-danger';
    else if (warnCount > 0 || healthPct < 95) summaryClass = 'status-warn';

    result.push({
      key: k,
      name,
      shortName,
      cells,
      summaryText: `${healthPct}%`,
      summaryClass,
    });
  }

  return result;
}

const lanes = computed(() => {
  if (isDetailMode.value) {
    return buildLanesFromHistoryRows(props.historyRows || [], effectiveHours.value);
  }
  if (selectedMode.value === '48h' && Array.isArray(fetchedRows.value)) {
    return buildLanesFromHistoryRows(fetchedRows.value, fetchedHours.value || 48);
  }
  const pts = Array.isArray(props.pingWindow) ? props.pingWindow : [];
  const losses = Array.isArray(props.lossWindow) ? props.lossWindow : [];
  const cellCount = backendWindowHours.value >= 48 ? 48 : 28;
  return buildLanesFromWindow(pts, losses, cellCount);
});

const showMatrix = computed(() => lanes.value.length > 0 || loading48h.value);
</script>
