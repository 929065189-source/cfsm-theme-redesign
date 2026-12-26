<template>
  <div class="detail-page">
    <div class="detail-topbar">
      <div class="mono" style="font-size:12px;color:var(--text-muted);">
        {{ detail?.name || id }}
      </div>
      <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
        <span v-if="dna" class="mini-badge mono" :style="{ borderColor: dna.energy.hex, color: dna.energy.hex }">
          {{ dna.serialPlate }} · {{ dna.coordStamp }}
        </span>
        <span
          class="ws-pill"
          :class="serversState.wsStatus"
          :title="`WS: subscribe=${id}`"
          :data-ws-subscribe="id"
          data-detail-ws-pill="true"
        >
          <span class="v3-ws-dot"></span>
          <span>{{ detailWsLabel }}</span>
        </span>
      </div>
    </div>

    <div v-if="serversState.detailError" class="error-banner">
      <div>
        <div class="error-banner-title">{{ t('loadFailedTitle') }}</div>
        <div class="error-banner-msg mono">{{ serversState.detailError }}</div>
      </div>
      <button class="icon-btn primary" type="button" @click="initServerDetail(id)">{{ t('retry') }}</button>
    </div>

    <div v-else-if="serversState.detailLoading && !detail" class="detail-section" style="padding:40px;text-align:center;border-radius:var(--radius-card);color:var(--text-muted);">
      Loading...
    </div>

    <template v-else-if="detail">
      <section
        class="detail-hero"
        :style="dna ? { '--node-energy': dna.energy.hex, '--node-energy-rgb': dna.energy.rgb } : {}"
        :data-archetype="dna?.archetype"
        data-depth-layer="2"
      >
        <div class="card-header detail-header">
          <div class="node-id-wrap detail-id-wrap">
            <RegionFlag :code="detail.region" :source-base="detail._sourceApiBase" />
            <OsIcon :os="detail.os" :source-base="detail._sourceApiBase" />
            <div class="detail-title-wrap">
              <div class="node-name-row detail-name-row">
                <span class="pulse-dot" :class="statusDotClass"></span>
                <span class="detail-node-name">{{ detail.name }}</span>
                <span v-if="isFlagOn(detail.ip_v4)" class="mini-badge v4">IPv4</span>
                <span v-if="isFlagOn(detail.ip_v6)" class="mini-badge v6">IPv6</span>
                <span v-if="maxLoss > 15" class="mini-badge danger num">{{ maxLoss.toFixed(1) }}%</span>
              </div>
              <div class="node-sub detail-node-sub">
                <span v-for="tg in tagList" :key="tg">#{{ tg }}</span>
                <span v-if="detail.region">{{ detail.region }}</span>
                <span v-if="detail.server_group">{{ detail.server_group }}</span>
              </div>
            </div>
          </div>

          <!-- Enlarged Live Download / Upload Speed Cards -->
          <div class="v3-detail-speed-duo num" data-depth-layer="4">
            <div class="v3-detail-speed-card is-down" data-detail-speed="down">
              <span class="v3-detail-speed-k status-good">↓ {{ t('speedDownload') }}</span>
              <div class="v3-detail-speed-val status-good">
                <KineticNumber :formatted="fmtSpeed(detail.net_in_speed)" size="inline" />
              </div>
            </div>
            <div class="v3-detail-speed-card is-up" data-detail-speed="up">
              <span class="v3-detail-speed-k status-normal">↑ {{ t('speedUpload') }}</span>
              <div class="v3-detail-speed-val status-normal">
                <KineticNumber :formatted="fmtSpeed(detail.net_out_speed)" size="inline" />
              </div>
            </div>
          </div>
        </div>

        <div class="detail-specs-grid">
          <div class="spec-item">
            <div class="spec-label">{{ t('cpuLabel') }}</div>
            <div class="spec-val">{{ detail.cpu_info || '--' }} ({{ detail.cpu_cores || 0 }}C · {{ detail.arch || '--' }})</div>
          </div>
          <div class="spec-item">
            <div class="spec-label">{{ t('osKernel') }}</div>
            <div class="spec-val">{{ detail.os || '--' }} · {{ detail.kernel_version || '--' }}</div>
          </div>
          <div class="spec-item">
            <div class="spec-label">{{ t('connProc') }}</div>
            <div class="spec-val num">TCP {{ detail.tcp_conn ?? 0 }} / UDP {{ detail.udp_conn ?? 0 }} · {{ detail.processes ?? 0 }}</div>
          </div>
          <div class="spec-item">
            <div class="spec-label">{{ t('uptimeLoad') }}</div>
            <div class="spec-val num">
              <span :title="detailOnline ? fmtUptime(detail.boot_time, lang, serversState.nowTs) : t('offline')">
                <KineticNumber
                  v-if="detailOnline && detailUptimeHours !== null"
                  :value="detailUptimeHours"
                  :decimals="1"
                  :unit="lang === 'zh' ? ' 小时' : ' h'"
                  size="inline"
                />
                <template v-else>{{ detailOnline ? '--' : t('offline') }}</template>
              </span>
              · {{ detail.load_avg || '--' }}
            </div>
          </div>
          <div class="spec-item">
            <div class="spec-label">{{ t('ramSwap') }}</div>
            <div class="spec-val num">
              {{ fmtMB(detail.ram_used) }} / {{ fmtMB(detail.ram_total) }}
              <template v-if="Number(detail.swap_total || 0) > 0"> (Swap {{ fmtMB(detail.swap_used) }})</template>
            </div>
          </div>
          <div class="spec-item">
            <div class="spec-label">{{ t('diskSpace') }}</div>
            <div class="spec-val num">{{ fmtMB(detail.disk_used) }} / {{ fmtMB(detail.disk_total) }}</div>
          </div>
          <div class="spec-item">
            <div class="spec-label">
              {{ t('monthlyTraffic') }} ({{ quotaModeLabel }})
              <span
                v-if="fmtTrafficLimit(detail.traffic_limit) && quotaTier.level >= 1"
                class="v3-table-quota-badge"
                :class="quotaTier.tier"
              >
                {{ t(quotaTier.badgeKey) }}
              </span>
            </div>
            <div class="spec-val num" :class="quotaTier.statusClass">
              {{ fmtBytes(monthlyUsed) }}
              <template v-if="fmtTrafficLimit(detail.traffic_limit)"> / {{ fmtTrafficLimit(detail.traffic_limit) }} ({{ trafficRatio.toFixed(1) }}%)</template>
            </div>
          </div>
          <div v-if="showBillingSpec" class="spec-item">
            <div class="spec-label">{{ t('billingExpire') }}</div>
            <div class="spec-val">
              {{ billingText }}
              <span v-if="isFlagOn(detail.auto_renewal)" class="mini-badge free" style="margin-left:4px;">{{ t('autoRenew') }}</span>
            </div>
          </div>
        </div>

        <!-- V2 Per-Node Visual DNA Customizer -->
        <div class="node-customizer" data-node-customizer>
          <div class="node-customizer-head">
            <span class="spec-label" style="margin:0;">{{ t('nodeCustomTitle') }}</span>
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              <button
                v-if="hasCustomOverride"
                class="icon-btn"
                type="button"
                
                @click="resetOverride"
              >
                {{ t('nodeResetDna') }}
              </button>
              <button
                v-if="configState.authorized"
                class="icon-btn primary"
                type="button"
                
                :disabled="configState.savingOptions"
                @click="saveNodeOverrideToCloud"
              >
                {{ configState.savingOptions ? t('saving') : t('nodeSaveDna') }}
              </button>
            </div>
          </div>
          <div class="node-customizer-body">
            <div class="node-cust-group">
              <span class="spec-label">{{ t('nodeArchetypeLabel') }}</span>
              <div class="node-arch-pills">
                <button
                  v-for="arch in archetypeChoices"
                  :key="arch.id"
                  type="button"
                  class="filter-pill"
                  :class="{ active: selectedArchetype === arch.id }"
                  :data-node-arch="arch.id"
                  @click="pickArchetype(arch.id)"
                >
                  {{ t(arch.labelKey) }}
                </button>
              </div>
            </div>
            <div class="node-cust-group">
              <span class="spec-label">{{ t('nodeEnergyLabel') }}</span>
              <div class="swatch-row">
                <button
                  v-for="e in ENERGY_PALETTE"
                  :key="e.id"
                  type="button"
                  class="swatch"
                  :class="{ active: dna?.energy.id === e.id }"
                  :style="{ background: e.hex }"
                  :title="lang === 'zh' ? e.labelZh : e.labelEn"
                  @click="pickEnergy(e.id)"
                ></button>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section v-if="showDiskIo || gpuList.length > 0" class="cond-panels">
        <div v-if="showDiskIo" class="cond-card">
          <div class="cond-title">
            <span>{{ t('diskIoTitle') }}</span>
            <span class="mini-badge num">{{ Number(detail.disk.util || 0).toFixed(1) }}%</span>
          </div>
          <div class="detail-specs-grid" style="grid-template-columns:repeat(3,minmax(0,1fr));">
            <div class="spec-item"><div class="spec-label">{{ t('readSpeed') }}</div><div class="spec-val num">{{ fmtSpeed(detail.disk.read_bps) }}</div></div>
            <div class="spec-item"><div class="spec-label">{{ t('writeSpeed') }}</div><div class="spec-val num">{{ fmtSpeed(detail.disk.write_bps) }}</div></div>
            <div class="spec-item"><div class="spec-label">{{ t('iopsLabel') }}</div><div class="spec-val num">{{ detail.disk.read_iops ?? 0 }} / {{ detail.disk.write_iops ?? 0 }}</div></div>
            <div class="spec-item"><div class="spec-label">{{ t('awaitLabel') }}</div><div class="spec-val num">{{ Number(detail.disk.await_ms || 0).toFixed(2) }} ms</div></div>
            <div class="spec-item"><div class="spec-label">{{ t('ioUtilLabel') }}</div><div class="spec-val num">{{ Number(detail.disk.util || 0).toFixed(1) }}%</div></div>
          </div>
        </div>

        <div v-if="gpuList.length > 0" class="cond-card">
          <div class="cond-title">
            <span>{{ t('gpuTitle') }}</span>
            <span class="mini-badge v6">{{ gpuList.length }} GPU</span>
          </div>
          <div style="display:flex;flex-direction:column;gap:8px;">
            <div v-for="g in gpuList" :key="g.id" class="spec-item" style="display:flex;justify-content:space-between;align-items:center;gap:10px;">
              <div>
                <div class="spec-label">GPU #{{ g.id }}</div>
                <div class="spec-val">{{ g.name }}</div>
              </div>
              <div class="num" style="font-size:18px;font-weight:800;color:var(--accent);">
                {{ g.info !== null && Number.isFinite(g.info) ? `${g.info.toFixed(1)}%` : 'N/A' }}
              </div>
            </div>
          </div>
        </div>
      </section>

      <section class="range-bar">
        <div style="font-size:13.5px;font-weight:750;">{{ t('historyTitle') }}</div>
        <div class="range-pills">
          <button
            v-for="item in rangeOptions"
            :key="item.h"
            class="range-btn"
            :class="{ active: serversState.historyHours === item.h }"
            :data-hours="item.h"
            type="button"
            :disabled="serversState.historyLoading"
            @click="selectHours(item.h)"
          >
            {{ t(item.key) }}
            <span v-if="item.h > 24 && !configState.authorized" style="font-size:12px;opacity:0.75;margin-left:2px;">🔒</span>
          </button>
        </div>
      </section>

      <div v-if="serversState.historyAuthRequired" id="historyAuthNotice" class="auth-notice">
        <div>
          <strong>🔒 {{ t('historyAuthTitle') }}</strong>
          <div style="font-size:12px;color:var(--text-secondary);margin-top:2px;">{{ t('historyAuthDesc') }}</div>
        </div>
        <a :href="adminUrl" class="icon-btn primary" >{{ t('goAdminLogin') }} ↗</a>
      </div>

      <div v-if="serversState.historyError" class="error-banner">
        <div>
          <div class="error-banner-title">{{ t('loadFailedTitle') }}</div>
          <div class="error-banner-msg mono">{{ serversState.historyError }}</div>
        </div>
        <button class="icon-btn primary" type="button" @click="loadServerHistory(id, serversState.historyHours)">
          {{ t('retry') }}
        </button>
      </div>

      <!-- M9 Reused 3-Lane Link Health Matrix (0 extra requests; synced with all 9 time ranges) -->
      <section
        v-if="detailPingKeys.length > 0 && serversState.historyRows.length > 0"
        class="v3-detail-health-wrap"
        data-detail-health-matrix="true"
      >
        <PingSparkline
          :history-rows="serversState.historyRows"
          :history-hours="serversState.historyHours"
          :active-keys="detailPingKeys"
          :line-names="detailLineNameMap"
        />
      </section>

      <section class="charts-grid">
        <HistoryChart
          :title="t('chartCompute')"
          :rows="computeRows"
          :series="computeSeries"
          unit="%"
          :fixed-max="100"
        />
        <HistoryChart
          :title="t('chartNetwork', { u: networkUnit })"
          :rows="networkRows"
          :series="networkSeries"
          :unit="networkUnit"
        />
        <HistoryChart
          v-if="pingSeries.length > 0"
          :title="t('chartPing')"
          :rows="pingRows"
          :series="pingSeries"
          unit="ms"
          full
        />
        <HistoryChart
          v-if="lossSeries.length > 0"
          :title="t('chartLoss')"
          :rows="lossRows"
          :series="lossSeries"
          unit="%"
          full
        />
        <HistoryChart
          v-if="hasHistoryDiskIo"
          :title="t('chartDiskIo')"
          :rows="diskIoRows"
          :series="diskIoSeries"
          unit="MB/s"
        />
        <HistoryChart
          v-if="historyGpuSeries.length > 0"
          :title="t('chartGpu')"
          :rows="gpuRows"
          :series="historyGpuSeries"
          unit="%"
          :fixed-max="100"
        />
      </section>
    </template>
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, watch } from 'vue';
import HistoryChart from '../components/HistoryChart.vue';
import KineticNumber from '../components/KineticNumber.vue';
import OsIcon from '../components/OsIcon.vue';
import PingSparkline from '../components/PingSparkline.vue';
import RegionFlag from '../components/RegionFlag.vue';
import { useI18n } from '../composables/useI18n.js';
import { getQuotaTier } from '../utils/statusColor.js';
import { getAdminUrl } from '../services/apiBase.js';
import { wsManager } from '../services/wsManager.js';
import {
  configState,
  persistThemeOptionsToCloud,
  resetNodeProfile,
  setNodeProfile,
  showToast
} from '../stores/configStore.js';
import { initServerDetail, loadServerHistory, serversState } from '../stores/serversStore.js';
import { ENERGY_PALETTE, getDeviceDna } from '../utils/deviceDna.js';
import {
  calcMonthlyUsedBytes,
  calcUptimeHours,
  fmtBytes,
  fmtMB,
  fmtSpeed,
  fmtTrafficLimit,
  fmtUptime,
  formatPriceInfo,
  getLineName,
  getMaxLoss,
  getTrafficCalcMode,
  getTrafficRatio,
  isFlagOn,
  isServerOnline,
  LINE_COLORS,
  LINE_KEYS,
  parseTags
} from '../utils/format.js';
import { hasValidDiskIo, parseGpuInfo } from '../utils/merge.js';

const props = defineProps({
  id: { type: String, required: true }
});

const { lang, t } = useI18n();

const detailWsLabel = computed(() => {
  const st = serversState.wsStatus;
  if (st === 'connected') return t('wsDetailLive');
  if (st === 'reconnecting') return t('wsDetailReconnecting');
  if (st === 'timeout' || st === 'paused') return t('wsDetailPaused');
  if (st === 'failed') return t('wsDetailFailed');
  return t('wsDetailConnecting');
});
const adminUrl = computed(() => getAdminUrl());

const archetypeChoices = [
  { id: 'dual-turbine', labelKey: 'archDualTurbine' },
  { id: 'optical-conduit', labelKey: 'archOpticalConduit' },
  { id: 'nano-pod', labelKey: 'archNanoPod' },
  { id: 'reactor-core', labelKey: 'archReactorCore' }
];

const rangeOptions = [
  { h: 0.167, key: 'hours10m' },
  { h: 0.5, key: 'hours30m' },
  { h: 1, key: 'hours1h' },
  { h: 6, key: 'hours6h' },
  { h: 12, key: 'hours12h' },
  { h: 24, key: 'hours24h' },
  { h: 48, key: 'hours48h' },
  { h: 96, key: 'hours96h' },
  { h: 168, key: 'hours168h' }
];

onMounted(() => {
  initServerDetail(props.id);
});

watch(
  () => props.id,
  (newId) => {
    if (newId) initServerDetail(newId);
  }
);

onBeforeUnmount(() => {
  wsManager.disconnect();
});

const detail = computed(() => serversState.activeDetail);
const detailOnline = computed(() => isServerOnline(detail.value, serversState.nowTs));
const detailUptimeHours = computed(() => calcUptimeHours(detail.value?.boot_time, serversState.nowTs));
const dna = computed(() =>
  detail.value ? getDeviceDna(detail.value, configState.themeOptions.nodeProfiles) : null
);
const selectedArchetype = computed(() => dna.value?.archetype || 'dual-turbine');
const hasCustomOverride = computed(() => Boolean(dna.value?.hasOverride));

function pickArchetype(arch) {
  setNodeProfile(props.id, { archetype: arch });
}

function pickEnergy(energyId) {
  setNodeProfile(props.id, { energy: energyId });
}

function resetOverride() {
  resetNodeProfile(props.id);
}

async function saveNodeOverrideToCloud() {
  const res = await persistThemeOptionsToCloud();
  if (res.ok) {
    showToast(t('nodeSavedDnaOk'));
  } else {
    showToast(res.message || 'Save failed');
  }
}

const tagList = computed(() => parseTags(detail.value?.tags));
const maxLoss = computed(() => getMaxLoss(detail.value));
const monthlyUsed = computed(() => calcMonthlyUsedBytes(detail.value));
const trafficRatio = computed(() => getTrafficRatio(detail.value));
const quotaTier = computed(() => getQuotaTier(trafficRatio.value, isServerOnline(detail.value, serversState.nowTs)));
const quotaModeLabel = computed(() => {
  const mode = getTrafficCalcMode(detail.value);
  if (mode === 'tx') return t('quotaModeTx');
  if (mode === 'rx') return t('quotaModeRx');
  if (mode === 'max') return t('quotaModeMax');
  return t('quotaModeTotal');
});
const showDiskIo = computed(() => hasValidDiskIo(detail.value?.disk));
const gpuList = computed(() => parseGpuInfo(detail.value?.gpu_info));

const statusDotClass = computed(() => {
  if (!isServerOnline(detail.value, serversState.nowTs)) return 'offline';
  if (maxLoss.value > 15) return 'danger';
  if (maxLoss.value > 5) return 'warn';
  return '';
});

const showBillingSpec = computed(
  () => Boolean(serversState.sysConfig?.show_price || serversState.sysConfig?.show_expire)
);

const billingText = computed(() => {
  const parts = [];
  if (serversState.sysConfig?.show_price) {
    const info = formatPriceInfo(detail.value);
    if (info.kind === 'free') parts.push(t('free'));
    else if (info.kind === 'paid') parts.push(`${info.currency}${info.amount} / ${info.cycle}`);
  }
  if (serversState.sysConfig?.show_expire && detail.value?.expire_date) {
    parts.push(detail.value.expire_date);
  }
  return parts.length ? parts.join(' · ') : t('unsetHidden');
});

function selectHours(h) {
  loadServerHistory(props.id, h);
}

const computeSeries = [
  { key: 'cpu', label: 'CPU %', color: '#0071e3', unit: '%' },
  { key: 'ram', label: 'RAM %', color: '#10b981', unit: '%' }
];
const computeRows = computed(() => {
  const ramTotal = Number(detail.value?.ram_total || 0);
  return serversState.historyRows.map((r) => ({
    ts: r.timestamp,
    cpu: typeof r.cpu === 'number' ? r.cpu : null,
    ram: typeof r.ram_used === 'number' && ramTotal > 0 ? (r.ram_used / ramTotal) * 100 : null
  }));
});

const networkUnit = computed(() => {
  let maxBps = 0;
  for (const r of serversState.historyRows) {
    if (typeof r.net_in_speed === 'number' && r.net_in_speed > maxBps) maxBps = r.net_in_speed;
    if (typeof r.net_out_speed === 'number' && r.net_out_speed > maxBps) maxBps = r.net_out_speed;
  }
  return maxBps > 0 && maxBps < 1048576 ? 'KB/s' : 'MB/s';
});

const networkSeries = computed(() => [
  { key: 'outRate', label: 'UP ↑', color: '#0284c7', unit: networkUnit.value },
  { key: 'inRate', label: 'DOWN ↓', color: '#059669', unit: networkUnit.value }
]);

const networkRows = computed(() => {
  const divisor = networkUnit.value === 'KB/s' ? 1024 : 1048576;
  return serversState.historyRows.map((r) => ({
    ts: r.timestamp,
    outRate: typeof r.net_out_speed === 'number' ? r.net_out_speed / divisor : null,
    inRate: typeof r.net_in_speed === 'number' ? r.net_in_speed / divisor : null
  }));
});

const pingSeries = computed(() => {
  const out = [];
  for (const key of LINE_KEYS) {
    const field = `ping_${key}`;
    const present =
      detail.value?.[field] !== false &&
      (detail.value?.[field] !== undefined ||
        serversState.historyRows.some((r) => r[field] !== undefined && r[field] !== false));
    if (!present) continue;
    out.push({
      key: field,
      rawKey: key,
      label: getLineName(key, configState.raw),
      color: LINE_COLORS[key] || '#0071e3',
      unit: 'ms'
    });
  }
  return out;
});

const detailPingKeys = computed(() => pingSeries.value.map((s) => s.rawKey));
const detailLineNameMap = computed(() => {
  const map = {};
  for (const s of pingSeries.value) map[s.rawKey] = s.label;
  return map;
});

const pingRows = computed(() =>
  serversState.historyRows.map((r) => {
    const row = { ts: r.timestamp };
    for (const se of pingSeries.value) {
      const v = r[se.key];
      row[se.key] = v === false || v === undefined ? false : v === null ? null : Number(v);
    }
    return row;
  })
);

const lossSeries = computed(() => {
  const out = [];
  for (const key of LINE_KEYS) {
    const field = `loss_${key}`;
    const present =
      detail.value?.[field] !== false &&
      (detail.value?.[field] !== undefined ||
        serversState.historyRows.some((r) => r[field] !== undefined && r[field] !== false));
    if (!present) continue;
    out.push({
      key: field,
      label: getLineName(key, configState.raw),
      color: LINE_COLORS[key] || '#dc2626',
      unit: '%'
    });
  }
  return out;
});

const lossRows = computed(() =>
  serversState.historyRows.map((r) => {
    const row = { ts: r.timestamp };
    for (const se of lossSeries.value) {
      const v = r[se.key];
      row[se.key] = v === false || v === undefined ? false : v === null ? null : Number(v);
    }
    return row;
  })
);

const hasHistoryDiskIo = computed(() => serversState.historyRows.some((r) => hasValidDiskIo(r.disk)));
const diskIoSeries = [
  { key: 'readMb', label: 'Read MB/s', color: '#0284c7', unit: 'MB/s' },
  { key: 'writeMb', label: 'Write MB/s', color: '#f97316', unit: 'MB/s' },
  { key: 'util', label: 'Util %', color: '#8b5cf6', unit: '%' }
];
const diskIoRows = computed(() =>
  serversState.historyRows.map((r) => ({
    ts: r.timestamp,
    readMb: hasValidDiskIo(r.disk) ? Number(r.disk.read_bps || 0) / 1048576 : null,
    writeMb: hasValidDiskIo(r.disk) ? Number(r.disk.write_bps || 0) / 1048576 : null,
    util: hasValidDiskIo(r.disk) ? Number(r.disk.util || 0) : null
  }))
);

const historyGpuSeries = computed(() => {
  const names = new Map();
  for (const r of serversState.historyRows) {
    for (const g of parseGpuInfo(r.gpu_info)) {
      if (!names.has(g.id)) names.set(g.id, g.name);
    }
  }
  const palette = ['#8b5cf6', '#06b6d4', '#10b981', '#f97316'];
  return Array.from(names.entries()).map(([gid, name], idx) => ({
    key: `gpu_${gid}`,
    label: `${name} (#${gid})`,
    color: palette[idx % palette.length],
    unit: '%'
  }));
});

const gpuRows = computed(() =>
  serversState.historyRows.map((r) => {
    const row = { ts: r.timestamp };
    const parsed = parseGpuInfo(r.gpu_info);
    for (const se of historyGpuSeries.value) {
      const gid = se.key.replace(/^gpu_/, '');
      const hit = parsed.find((g) => g.id === gid);
      row[se.key] = hit && hit.info !== null && Number.isFinite(hit.info) ? hit.info : null;
    }
    return row;
  })
);
</script>
