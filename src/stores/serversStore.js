import { reactive } from 'vue';
import { apiGetHistoryAll, apiGetServer, apiGetServers } from '../services/api.js';
import { getApiBases, getPrimaryApiBase } from '../services/apiBase.js';
import { wsManager } from '../services/wsManager.js';
import { isServerOnline } from '../utils/format.js';
import { extractSamplePayload, mergeServerIncremental } from '../utils/merge.js';
import { configState } from './configStore.js';

const BW_HISTORY_MAX = 20;
const LINK_KEYS = ['ct', 'cu', 'cm', 'bd', 'node_1', 'node_2', 'node_3', 'node_4'];

export const serversState = reactive({
  loaded: false,
  loading: false,
  error: '',
  servers: [],
  nowTs: Date.now(),
  bwHistory: [],
  stats: {
    total: 0,
    online: 0,
    offline: 0,
    globalSpeedIn: 0,
    globalSpeedOut: 0,
    globalNetTx: 0,
    globalNetRx: 0
  },
  regionStats: {},
  sysConfig: {
    show_price: false,
    show_expire: false,
    show_tf: false,
    show_three_net_details: false
  },
  wsStatus: 'idle',
  wsTimeoutModalOpen: false,
  lastPulseMap: {},

  // Detail state
  detailLoading: false,
  detailError: '',
  activeDetail: null,
  detailSourceBase: '',
  historyLoading: false,
  historyError: '',
  historyAuthRequired: false,
  historyHours: 0.167,
  historyRows: []
});

const serverSourceMap = new Map(); // serverId -> sourceApiBase
let baseToIdsMap = new Map(); // baseUrl -> string[]
let dashboardInFlight = null;
let detailInFlight = null;
let detailInFlightId = '';
let nowTickTimer = null;
let lastDetailHistoryAppendTs = 0;

function scheduleNowTick() {
  if (typeof window === 'undefined' || nowTickTimer !== null) return;
  nowTickTimer = setTimeout(() => {
    nowTickTimer = null;
    serversState.nowTs = Date.now();
    if (serversState.servers.length > 0) {
      recomputeLiveStats(false);
    }
    scheduleNowTick();
  }, 15000);
}

function recomputeLiveStats(pushBwSample = false) {
  const now = serversState.nowTs || Date.now();
  const list = serversState.servers || [];
  let online = 0;
  let speedIn = 0;
  let speedOut = 0;
  let netRx = 0;
  let netTx = 0;
  const nextRegionStats = {};

  for (const s of list) {
    const isOn = isServerOnline(s, now);
    if (isOn) {
      online += 1;
      speedIn += Number(s.net_in_speed || 0);
      speedOut += Number(s.net_out_speed || 0);
    }
    netRx += Number(s.net_rx ?? s.net_in_total ?? s.rx_total ?? 0);
    netTx += Number(s.net_tx ?? s.net_out_total ?? s.tx_total ?? 0);
    const code = String(s.region || s.country_code || 'OTHER').trim().toUpperCase() || 'OTHER';
    nextRegionStats[code] = (nextRegionStats[code] || 0) + 1;
  }

  serversState.stats.total = list.length;
  serversState.stats.online = online;
  serversState.stats.offline = Math.max(0, list.length - online);
  serversState.stats.globalSpeedIn = speedIn;
  serversState.stats.globalSpeedOut = speedOut;
  if (netRx > 0 || serversState.stats.globalNetRx === 0) {
    serversState.stats.globalNetRx = netRx;
  }
  if (netTx > 0 || serversState.stats.globalNetTx === 0) {
    serversState.stats.globalNetTx = netTx;
  }
  serversState.regionStats = nextRegionStats;

  if (pushBwSample) {
    const nextHist = serversState.bwHistory.slice();
    nextHist.push({ in: speedIn, out: speedOut, ts: now });
    if (nextHist.length > BW_HISTORY_MAX) {
      nextHist.splice(0, nextHist.length - BW_HISTORY_MAX);
    }
    serversState.bwHistory = nextHist;
  }
}

function appendDetailHistoryLive(detail, sampleTs) {
  if (!detail || serversState.historyHours > 1 || serversState.historyRows.length === 0) return;
  const now = Number(sampleTs || Date.now());
  if (now - lastDetailHistoryAppendTs < 1000) return;
  lastDetailHistoryAppendTs = now;

  const row = {
    timestamp: now,
    cpu: Number(detail.cpu || 0),
    ram_used: Number(detail.ram_used || 0),
    ram_total: Number(detail.ram_total || 0),
    disk_used: Number(detail.disk_used || 0),
    disk_total: Number(detail.disk_total || 0),
    net_in_speed: Number(detail.net_in_speed || 0),
    net_out_speed: Number(detail.net_out_speed || 0),
    load_1: detail.load_1,
    disk: detail.disk,
    gpu_info: detail.gpu_info
  };
  for (const k of LINK_KEYS) {
    if (detail[`ping_${k}`] !== undefined) row[`ping_${k}`] = detail[`ping_${k}`];
    if (detail[`loss_${k}`] !== undefined) row[`loss_${k}`] = detail[`loss_${k}`];
  }

  const cutoff = now - serversState.historyHours * 3600 * 1000;
  const nextRows = serversState.historyRows.slice();
  nextRows.push(row);
  while (nextRows.length > 2 && Number(nextRows[0]?.timestamp || 0) < cutoff) {
    nextRows.shift();
  }
  serversState.historyRows = nextRows;
}

function applyLatestReportUpdates(server, updates) {
  if (!Array.isArray(updates) || !updates.length) return server;
  let cur = server;
  for (const u of updates) {
    if (u?.serverId && u.serverId !== server.id) continue;
    for (const sample of u?.samples || []) {
      const raw = extractSamplePayload(sample);
      cur = mergeServerIncremental(cur, raw, sample?.ts);
    }
  }
  return cur;
}

wsManager.setCallbacks({
  onStatusChange: (status) => {
    serversState.wsStatus = status;
  },
  onTimeout: () => {
    serversState.wsTimeoutModalOpen = true;
  },
  onFlush: (batchMap) => {
    const now = Date.now();
    serversState.nowTs = now;

    if (serversState.servers.length > 0) {
      let touched = false;
      for (let i = 0; i < serversState.servers.length; i++) {
        const cur = serversState.servers[i];
        const upd = batchMap.get(cur.id);
        if (upd) {
          serversState.servers[i] = mergeServerIncremental(cur, upd.patch, upd.ts || now);
          serversState.lastPulseMap[cur.id] = now;
          touched = true;
        }
      }
      if (touched) {
        recomputeLiveStats(true);
      }
    }

    if (serversState.activeDetail) {
      const upd = batchMap.get(serversState.activeDetail.id);
      if (upd) {
        const merged = mergeServerIncremental(
          serversState.activeDetail,
          upd.patch,
          upd.ts || now
        );
        serversState.activeDetail = merged;
        serversState.lastPulseMap[merged.id] = now;
        appendDetailHistoryLive(merged, upd.ts || now);
      }
    }
  }
});

export function getServerSourceBase(serverId) {
  return serverSourceMap.get(serverId) || getPrimaryApiBase();
}

async function fetchDashboardData() {
  const bases = getApiBases();
  const settled = await Promise.allSettled(bases.map((b) => apiGetServers(b).then((res) => ({ base: b, res }))));

  const mergedServers = [];
  const nextBaseToIds = new Map();
  const nextRegionStats = {};
  const aggStats = {
    total: 0,
    online: 0,
    offline: 0,
    globalSpeedIn: 0,
    globalSpeedOut: 0,
    globalNetTx: 0,
    globalNetRx: 0
  };
  let mergedSysConfig = null;
  let firstError = null;

  for (const item of settled) {
    if (item.status !== 'fulfilled') {
      if (!firstError) firstError = item.reason;
      continue;
    }
    const { base, res } = item.value;
    const list = Array.isArray(res?.servers) ? res.servers : [];
    const idsForBase = [];
    for (const rawSrv of list) {
      if (!rawSrv || !rawSrv.id) continue;
      serverSourceMap.set(rawSrv.id, base);
      idsForBase.push(rawSrv.id);
      const hydrated = applyLatestReportUpdates(rawSrv, res?.latestReportUpdates);
      mergedServers.push({ ...hydrated, _sourceApiBase: base });
    }
    nextBaseToIds.set(base, idsForBase);

    if (res?.stats) {
      aggStats.total += Number(res.stats.total || 0);
      aggStats.online += Number(res.stats.online || 0);
      aggStats.offline += Number(res.stats.offline || 0);
      aggStats.globalSpeedIn += Number(res.stats.globalSpeedIn || 0);
      aggStats.globalSpeedOut += Number(res.stats.globalSpeedOut || 0);
      aggStats.globalNetTx += Number(res.stats.globalNetTx || 0);
      aggStats.globalNetRx += Number(res.stats.globalNetRx || 0);
    }

    if (res?.regionStats && typeof res.regionStats === 'object') {
      for (const [k, v] of Object.entries(res.regionStats)) {
        nextRegionStats[k] = (nextRegionStats[k] || 0) + Number(v || 0);
      }
    }

    if (res?.sysConfig && !mergedSysConfig) {
      mergedSysConfig = { ...res.sysConfig };
    }
  }

  if (mergedServers.length === 0 && firstError) {
    throw firstError;
  }

  baseToIdsMap = nextBaseToIds;
  serversState.nowTs = Date.now();
  serversState.servers = mergedServers;
  serversState.stats = aggStats;
  serversState.regionStats = nextRegionStats;
  if (mergedSysConfig) {
    serversState.sysConfig = {
      show_price: Boolean(mergedSysConfig.show_price),
      show_expire: Boolean(mergedSysConfig.show_expire),
      show_tf: Boolean(mergedSysConfig.show_tf),
      show_three_net_details: Boolean(mergedSysConfig.show_three_net_details)
    };
  }
  recomputeLiveStats(true);
  serversState.loaded = true;
}

export function initDashboard({ forceRest = false } = {}) {
  scheduleNowTick();
  wsManager.setTimeoutMinutes(configState.frontendWsTimeoutMinutes);
  if (dashboardInFlight) return dashboardInFlight;
  if (serversState.loaded && !forceRest) {
    wsManager.connectDashboard(baseToIdsMap);
    return Promise.resolve();
  }
  serversState.loading = true;
  serversState.error = '';
  dashboardInFlight = fetchDashboardData()
    .then(() => {
      wsManager.connectDashboard(baseToIdsMap);
    })
    .catch((err) => {
      serversState.error = err?.message || 'Failed to load servers';
    })
    .finally(() => {
      serversState.loading = false;
      dashboardInFlight = null;
    });
  return dashboardInFlight;
}

async function resolveAndFetchServer(serverId) {
  const known = serverSourceMap.get(serverId);
  const candidates = known
    ? [known, ...getApiBases().filter((b) => b !== known)]
    : getApiBases();

  let lastErr = null;
  for (const base of candidates) {
    try {
      const server = await apiGetServer(base, serverId);
      serverSourceMap.set(serverId, base);
      return { base, server: applyLatestReportUpdates(server, server?.latestReportUpdates) };
    } catch (err) {
      lastErr = err;
      if (err?.status === 401 || err?.status === 403) throw err;
    }
  }
  throw lastErr || new Error('Server not found');
}

export function initServerDetail(serverId) {
  scheduleNowTick();
  if (detailInFlight && detailInFlightId === serverId) {
    return detailInFlight;
  }
  wsManager.disconnect();
  wsManager.setTimeoutMinutes(configState.frontendWsTimeoutMinutes);

  serversState.detailLoading = true;
  serversState.detailError = '';
  serversState.historyError = '';
  serversState.historyAuthRequired = false;
  serversState.historyHours = 0.167;
  serversState.historyRows = [];
  lastDetailHistoryAppendTs = 0;

  detailInFlightId = serverId;
  detailInFlight = (async () => {
    try {
      const { base, server } = await resolveAndFetchServer(serverId);
      serversState.nowTs = Date.now();
      serversState.detailSourceBase = base;
      serversState.activeDetail = { ...server, _sourceApiBase: base };
      if (server?.sysConfig) {
        serversState.sysConfig = { ...serversState.sysConfig, ...server.sysConfig };
      }
      serversState.detailLoading = false;

      wsManager.connectDetail(base, serverId);
      await loadServerHistory(serverId, 0.167, base);
    } catch (err) {
      serversState.detailLoading = false;
      serversState.detailError = err?.message || 'Failed to load server detail';
    } finally {
      if (detailInFlightId === serverId) {
        detailInFlight = null;
        detailInFlightId = '';
      }
    }
  })();
  return detailInFlight;
}

export async function loadServerHistory(serverId, hours, baseOverride = '') {
  const base = baseOverride || serversState.detailSourceBase || getServerSourceBase(serverId);
  serversState.historyLoading = true;
  serversState.historyError = '';
  try {
    const rows = await apiGetHistoryAll(base, serverId, hours);
    serversState.historyHours = Number(hours);
    serversState.historyAuthRequired = false;
    serversState.historyRows = Array.isArray(rows) ? rows : [];
    lastDetailHistoryAppendTs = 0;
  } catch (err) {
    if (err?.status === 401 && Number(hours) > 24) {
      serversState.historyAuthRequired = true;
    } else {
      serversState.historyError = err?.message || 'Failed to load history';
    }
  } finally {
    serversState.historyLoading = false;
  }
}

export async function handleVisibilityChange(routeName, routeServerId) {
  if (typeof document === 'undefined') return;
  if (document.hidden) {
    wsManager.pauseForVisibility();
    return;
  }
  if (!wsManager.canResumeOnVisibility()) return;

  try {
    serversState.nowTs = Date.now();
    if (routeName === 'detail' && routeServerId) {
      const base = serversState.detailSourceBase || getServerSourceBase(routeServerId);
      const server = await apiGetServer(base, routeServerId);
      serversState.activeDetail = {
        ...applyLatestReportUpdates(server, server?.latestReportUpdates),
        _sourceApiBase: base
      };
      wsManager.resumeAfterRest();
    } else if (routeName === 'dashboard') {
      await fetchDashboardData();
      wsManager.resumeAfterRest(baseToIdsMap);
    }
  } catch {
    wsManager.resumeAfterRest();
  }
}

export function confirmWsTimeoutContinue() {
  serversState.wsTimeoutModalOpen = false;
  wsManager.confirmContinueAfterTimeout();
}

export function declineWsTimeout() {
  serversState.wsTimeoutModalOpen = false;
  wsManager.declineAfterTimeout();
}

export function reconnectWsManually() {
  wsManager.manualReconnect();
}
