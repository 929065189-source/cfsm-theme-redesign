<template>
  <div class="v3-table-panel" data-depth-layer="1">
    <div class="table-scroll">
      <table class="v3-ops-table">
        <thead>
          <tr>
            <th class="sticky-col">{{ t('colNode') }}</th>
            <th>{{ t('colCpu') }}</th>
            <th>{{ t('colRam') }}</th>
            <th>{{ t('colDisk') }}</th>
            <th>{{ t('colLoad') }}</th>
            <th>{{ t('colBw') }}</th>
            <th v-if="sysConfig.show_tf">{{ t('colQuota') }}</th>
            <th v-if="sysConfig.show_three_net_details">{{ t('colPing') }}</th>
            <th>{{ t('colUptime') }}</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="(s, idx) in servers"
            :key="s.id"
            :class="{ 'is-offline': !isOnline(s) }"
            :data-server-id="s.id"
            @click="$emit('open', s.id)"
          >
            <td class="sticky-col">
              <div class="v3-tbl-node">
                <span class="v3-tbl-status-dot" :class="isOnline(s) ? 'status-good' : 'status-muted'" aria-hidden="true"></span>
                <span class="v3-card-serial num">No.{{ String(idx + 1).padStart(2, '0') }}</span>
                <RegionFlag :code="s.region || s.country_code" :source-base="s._sourceApiBase" />
                <OsIcon :os="s.os" :source-base="s._sourceApiBase" />
                <span class="v3-tbl-node-name" :title="s.name">{{ s.name }}</span>
                <span v-if="ipStackOf(s)" class="v3-badge v3-badge-muted num">{{ ipStackOf(s) }}</span>
              </div>
            </td>

            <td v-for="m in hwCols(s)" :key="m.k" class="num">
              <div class="v3-tbl-metric">
                <div class="v3-tbl-metric-top">
                  <strong :class="m.cls">
                    <KineticNumber :value="m.val" :decimals="m.dec" :unit="m.unit" size="inline" />
                  </strong>
                  <span class="v3-table-sub">{{ m.sub }}</span>
                </div>
                <div class="v3-tbl-bar" aria-hidden="true">
                  <span class="v3-tbl-bar-fill" :style="{ width: m.bar + '%', background: statusColorVar(m.cls) }"></span>
                </div>
                <div v-if="m.hint" class="v3-tbl-hint">{{ m.hint }}</div>
              </div>
            </td>

            <td class="num">
              <div class="v3-tbl-speed">
                <span class="v3-tbl-speed-row" :class="statusClassSpeed(s.net_in_speed, 'down', isOnline(s))">
                  ↓ <KineticNumber :formatted="fmtSpeed(s.net_in_speed)" size="inline" />
                </span>
                <span class="v3-tbl-speed-row" :class="statusClassSpeed(s.net_out_speed, 'up', isOnline(s))">
                  ↑ <KineticNumber :formatted="fmtSpeed(s.net_out_speed)" size="inline" />
                </span>
              </div>
            </td>

            <td v-if="sysConfig.show_tf" class="num">
              <div v-if="parseLimitBytes(s.traffic_limit) > 0" class="v3-tbl-quota">
                <div class="v3-tbl-metric-top">
                  <strong :class="quotaInfo(s).statusClass">{{ getTrafficRatio(s).toFixed(1) }}%</strong>
                  <span class="v3-table-sub">/ {{ fmtTrafficLimit(s.traffic_limit) }}</span>
                  <span v-if="quotaInfo(s).level >= 1" class="v3-table-quota-badge" :class="quotaInfo(s).tier">{{ t(quotaInfo(s).badgeKey) }}</span>
                </div>
                <div class="v3-tbl-bar" aria-hidden="true">
                  <span class="v3-tbl-bar-fill" :style="{ width: clampPct(getTrafficRatio(s)) + '%', background: quotaInfo(s).barColorVar }"></span>
                </div>
              </div>
              <span v-else class="v3-table-sub">{{ fmtBytes(unlimitedTotal(s)) }}</span>
            </td>

            <td v-if="sysConfig.show_three_net_details" class="num">
              <div class="v3-tbl-net-list">
                <div v-for="ln in netLinesOf(s)" :key="ln.key" class="v3-tbl-net-row" :data-carrier="ln.key">
                  <span class="v3-tbl-net-name">{{ ln.name }}</span>
                  <span class="v3-tbl-net-ms" :class="ln.pingCls">{{ ln.pingText }}</span>
                  <span class="v3-tbl-net-loss" :class="ln.lossCls">
                    <span class="v3-tbl-loss-dot" aria-hidden="true"></span>{{ ln.lossText }}
                  </span>
                </div>
              </div>
            </td>

            <td class="num">
              <div class="v3-tbl-life">
                <span
                  class="v3-tbl-uptime"
                  :class="uptimeCls(s)"
                  :title="isOnline(s) ? fmtUptime(s.boot_time, lang, serversState.nowTs) : t('offline')"
                >
                  <KineticNumber
                    v-if="isOnline(s) && uptimeHoursOf(s) !== null"
                    :value="uptimeHoursOf(s)"
                    :decimals="1"
                    :unit="lang === 'zh' ? ' 小时' : ' h'"
                    size="inline"
                  />
                  <template v-else>{{ isOnline(s) ? '--' : t('offline') }}</template>
                </span>
                <span v-if="showExpire && expireSummaryOf(s)" class="v3-tbl-expire" :class="expireSummaryOf(s).cls">
                  {{ expireSummaryOf(s).text }}
                </span>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue';
import { useI18n } from '../composables/useI18n.js';
import { serversState } from '../stores/serversStore.js';
import {
  calcUptimeHours, fmtBytes, fmtExpireDateStr, fmtExpireDays, fmtMB, fmtSpeed,
  fmtTrafficLimit, fmtUptime, getActiveLines, getTrafficRatio, isFlagOn,
  isServerOnline, parseLimitBytes, parseLoadTriplet,
} from '../utils/format.js';
import {
  getQuotaTier, statusClassExpire, statusClassLoad, statusClassLoss,
  statusClassPing, statusClassResource, statusClassSpeed, statusColorVar,
} from '../utils/statusColor.js';
import KineticNumber from './KineticNumber.vue';
import OsIcon from './OsIcon.vue';
import RegionFlag from './RegionFlag.vue';

const props = defineProps({
  servers: { type: Array, default: () => [] },
  config: { type: Object, default: () => ({}) },
  sysConfig: { type: Object, default: () => ({}) },
});
defineEmits(['open']);
const { lang, t } = useI18n();
const showExpire = computed(() => isFlagOn(props.sysConfig?.show_expire));

const clampPct = (v) => { const n = Number(v || 0); return Math.max(0, Math.min(100, Number.isFinite(n) ? n : 0)); };
const isOnline = (s) => isServerOnline(s, serversState.nowTs);
function ipStackOf(s) {
  const v4 = isFlagOn(s.ip_v4) || isFlagOn(s.ipv4);
  const v6 = isFlagOn(s.ip_v6) || isFlagOn(s.ipv6);
  return v4 && v6 ? 'V4·V6' : v4 ? 'V4' : v6 ? 'V6' : '';
}
function hwCols(s) {
  const on = isOnline(s);
  const cores = Math.max(1, Number(s.cpu_cores || 1));
  const cpu = Number(s.cpu || 0);
  const ram = Number(s.ram_total || 0) > 0 ? Math.round((Number(s.ram_used || 0) / Number(s.ram_total)) * 100) : 0;
  const disk = Number(s.disk_total || 0) > 0 ? Math.round((Number(s.disk_used || 0) / Number(s.disk_total)) * 100) : 0;
  const l1 = parseLoadTriplet(s).l1;
  const lRatio = Math.round((l1 / cores) * 100);
  const swapHint = Number(s.swap_total || 0) > 0 && Number(s.swap_used || 0) > 0 ? `Swap ${fmtMB(s.swap_used)}` : '';
  return [
    { k: 'cpu', val: cpu, dec: 1, unit: '%', sub: `${cores}C`, bar: clampPct(cpu), cls: statusClassResource(cpu, on) },
    { k: 'ram', val: ram, dec: 0, unit: '%', sub: `${fmtMB(s.ram_used)}/${fmtMB(s.ram_total)}`, bar: clampPct(ram), cls: statusClassResource(ram, on), hint: swapHint },
    { k: 'disk', val: disk, dec: 0, unit: '%', sub: `${fmtMB(s.disk_used)}/${fmtMB(s.disk_total)}`, bar: clampPct(disk), cls: statusClassResource(disk, on) },
    { k: 'load', val: l1, dec: 2, unit: '', sub: `${lRatio}%`, bar: Math.min(100, lRatio), cls: statusClassLoad(l1, cores, on) },
  ];
}
const quotaInfo = (s) => getQuotaTier(getTrafficRatio(s), isOnline(s));
function unlimitedTotal(s) {
  return (Number(s.net_tx_monthly || 0) || Number(s.net_tx ?? s.net_out_total ?? s.tx_total ?? 0))
    + (Number(s.net_rx_monthly || 0) || Number(s.net_rx ?? s.net_in_total ?? s.rx_total ?? 0));
}
const uptimeHoursOf = (s) => calcUptimeHours(s.boot_time, serversState.nowTs);
function uptimeCls(s) {
  if (!isOnline(s)) return 'status-muted';
  const h = uptimeHoursOf(s);
  return h === null || h >= 24 ? 'status-good' : h >= 1 ? 'status-normal' : 'status-warn';
}
function expireSummaryOf(s) {
  const dateStr = fmtExpireDateStr(s.expire_date);
  const days = fmtExpireDays(s.expire_date, serversState.nowTs);
  if (!dateStr || days === null) return null;
  return days < 0
    ? { text: `${dateStr} · ${t('expired')}`, cls: 'status-danger' }
    : { text: `${dateStr} · ${days}${t('daysLeft')}`, cls: statusClassExpire(days) };
}
function netLinesOf(s) {
  const on = isOnline(s);
  return getActiveLines(s, props.config).slice(0, 3).map((l) => {
    const pingText = l.ping.state === 'value' ? `${Math.round(l.ping.value)}ms` : l.ping.state === 'timeout' ? t('timeout') : '--';
    const pingCls = l.ping.state === 'value' ? statusClassPing(l.ping, on) : l.ping.state === 'timeout' && on ? 'status-danger' : 'status-muted';
    const isLossTimeout = l.loss.state === 'timeout' || l.ping.state === 'timeout';
    const lossText = l.loss.state === 'value' ? `${Number(l.loss.value).toFixed(1)}%` : isLossTimeout ? t('timeout') : '0.0%';
    const lossCls = l.loss.state === 'value' ? statusClassLoss(l.loss, on) : isLossTimeout && on ? 'status-danger' : 'status-good';
    return { key: l.key, name: l.name, pingText, pingCls, lossText, lossCls };
  });
}
</script>
