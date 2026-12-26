export const ALLOWED_HISTORY_HOURS = [0.167, 0.5, 1, 6, 12, 24, 48, 96, 168];

export const LINE_KEYS = ['ct', 'cu', 'cm', 'bd', 'node_1', 'node_2', 'node_3', 'node_4'];

export const LINE_COLORS = {
  ct: '#0071e3',
  cu: '#f97316',
  cm: '#10b981',
  bd: '#8b5cf6',
  node_1: '#ec4899',
  node_2: '#06b6d4',
  node_3: '#eab308',
  node_4: '#6366f1'
};

export function isFlagOn(val) {
  return val === true || val === 1 || String(val) === '1';
}

export function fmtBytes(bytes) {
  const n = Number(bytes);
  if (!Number.isFinite(n) || n <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB', 'PB'];
  const idx = Math.min(units.length - 1, Math.floor(Math.log(n) / Math.log(1024)));
  const val = n / Math.pow(1024, idx);
  return `${val.toFixed(idx >= 3 ? 2 : 1)} ${units[idx]}`;
}

export function fmtSpeed(bps) {
  const n = Number(bps);
  if (!Number.isFinite(n) || n <= 0) return '0 B/s';
  const units = ['B/s', 'KB/s', 'MB/s', 'GB/s'];
  const idx = Math.min(units.length - 1, Math.floor(Math.log(n) / Math.log(1024)));
  const val = n / Math.pow(1024, idx);
  return `${val.toFixed(idx >= 2 ? 1 : 0)} ${units[idx]}`;
}

export function fmtMB(mb) {
  const n = Number(mb);
  if (!Number.isFinite(n) || n <= 0) return '0 MB';
  if (n >= 1024 * 1024) return `${(n / (1024 * 1024)).toFixed(2)} TB`;
  if (n >= 1024) return `${(n / 1024).toFixed(n >= 10240 ? 0 : 1)} GB`;
  return `${Math.round(n)} MB`;
}

export function parseLimitBytes(str) {
  if (!str) return 0;
  const m = String(str).trim().match(/^([\d.]+)\s*(PB|TB|GB|MB|KB|B)?$/i);
  if (!m) return 0;
  const val = parseFloat(m[1]);
  if (!Number.isFinite(val) || val <= 0) return 0;
  const unit = (m[2] || 'GB').toUpperCase();
  const mult = {
    B: 1,
    KB: 1024,
    MB: 1024 ** 2,
    GB: 1024 ** 3,
    TB: 1024 ** 4,
    PB: 1024 ** 5
  }[unit] || 1024 ** 3;
  return val * mult;
}

export function fmtTrafficLimit(str) {
  const bytes = parseLimitBytes(str);
  if (!bytes) return '';
  return fmtBytes(bytes).replace(/\.0+(?=\s)/, '');
}

export function getTrafficCalcMode(server) {
  const mode = String(server?.traffic_calc_type || 'total').trim().toLowerCase();
  if (mode === 'in' || mode === 'rx' || mode === 'dl' || mode === 'down') return 'rx';
  if (mode === 'out' || mode === 'tx' || mode === 'ul' || mode === 'up') return 'tx';
  if (mode === 'max') return 'max';
  return 'total';
}

export function calcMonthlyUsedBytes(server) {
  const rx = Number(server?.net_rx_monthly || 0);
  const tx = Number(server?.net_tx_monthly || 0);
  const mode = getTrafficCalcMode(server);
  if (mode === 'rx') return rx;
  if (mode === 'tx') return tx;
  if (mode === 'max') return Math.max(rx, tx);
  return rx + tx;
}

export function getTrafficRatio(server) {
  const limit = parseLimitBytes(server?.traffic_limit);
  if (!limit) return 0;
  return Math.max(0, (calcMonthlyUsedBytes(server) / limit) * 100);
}

export function parseLoadTriplet(server) {
  const rawAvg = String(server?.load_avg ?? '').trim();
  const parts = rawAvg
    ? rawAvg
        .split(/[\s,/]+/)
        .map((x) => Number(x))
        .filter((n) => Number.isFinite(n))
    : [];
  const l1 = Number.isFinite(parts[0])
    ? parts[0]
    : Number.isFinite(Number(server?.load_1))
      ? Number(server.load_1)
      : 0;
  const l5 = Number.isFinite(parts[1])
    ? parts[1]
    : Number.isFinite(Number(server?.load_5))
      ? Number(server.load_5)
      : null;
  const l15 = Number.isFinite(parts[2])
    ? parts[2]
    : Number.isFinite(Number(server?.load_15))
      ? Number(server.load_15)
      : null;
  return { l1, l5, l15 };
}

export function fmtUptime(bootTime, lang = 'zh', nowTs = Date.now()) {
  const bt = Number(bootTime);
  if (!Number.isFinite(bt) || bt <= 0) return '--';
  const ms = bt < 1e12 ? bt * 1000 : bt;
  const diff = Math.max(0, Number(nowTs || Date.now()) - ms);
  const days = Math.floor(diff / 86400000);
  const hours = Math.floor((diff % 86400000) / 3600000);
  const mins = Math.floor((diff % 3600000) / 60000);
  if (days > 0) return lang === 'zh' ? `${days}天 ${hours}时` : `${days}d ${hours}h`;
  if (hours > 0) return lang === 'zh' ? `${hours}时 ${mins}分` : `${hours}h ${mins}m`;
  return lang === 'zh' ? `${mins}分` : `${mins}m`;
}

export function calcUptimeHours(bootTime, nowTs = Date.now()) {
  const bt = Number(bootTime);
  if (!Number.isFinite(bt) || bt <= 0) return null;
  const ms = bt < 1e12 ? bt * 1000 : bt;
  return Math.max(0, (Number(nowTs || Date.now()) - ms) / 3600000);
}

export function isServerOnline(server, nowTs = Date.now()) {
  if (!server || typeof server !== 'object') return false;
  const rawTs = Number(server.last_updated || server.timestamp || 0);
  if (Number.isFinite(rawTs) && rawTs > 0) {
    const tsMs = rawTs < 1e12 ? rawTs * 1000 : rawTs;
    return Number(nowTs || Date.now()) - tsMs < 5 * 60 * 1000;
  }
  if (typeof server.is_online === 'boolean') return server.is_online;
  return false;
}

export function pctClass(pct, warnAt = 70, dangerAt = 88) {
  const n = Number(pct || 0);
  if (n >= dangerAt) return 'danger';
  if (n >= warnAt) return 'warn';
  return 'ok';
}

export function normalizePingState(val) {
  if (val === false || val === undefined || val === '') {
    return { state: 'hidden', value: null };
  }
  if (val === null) {
    return { state: 'timeout', value: null };
  }
  const n = Number(val);
  if (!Number.isFinite(n)) {
    return { state: 'hidden', value: null };
  }
  return { state: 'value', value: n };
}

export function getLineName(key, config = {}) {
  const map = {
    ct: config.custom_ct_name || '电信',
    cu: config.custom_cu_name || '联通',
    cm: config.custom_cm_name || '移动',
    bd: config.custom_bd_name || 'BGP',
    node_1: config.node_1_name || 'Node 1',
    node_2: config.node_2_name || 'Node 2',
    node_3: config.node_3_name || 'Node 3',
    node_4: config.node_4_name || 'Node 4'
  };
  return map[key] || key.toUpperCase();
}

export function getActiveLines(server, config = {}) {
  const out = [];
  for (const key of LINE_KEYS) {
    const pState = normalizePingState(server?.[`ping_${key}`]);
    const lState = normalizePingState(server?.[`loss_${key}`]);
    if (pState.state === 'hidden' && lState.state === 'hidden') continue;
    out.push({
      key,
      name: getLineName(key, config),
      color: LINE_COLORS[key] || '#0071e3',
      ping: pState,
      loss: lState
    });
  }
  return out;
}

export function getMaxLoss(server) {
  let max = 0;
  for (const key of LINE_KEYS) {
    const v = server?.[`loss_${key}`];
    if (typeof v === 'number' && Number.isFinite(v) && v > max) {
      max = v;
    }
  }
  return max;
}

export function getAvgPing(server) {
  const vals = [];
  for (const key of LINE_KEYS) {
    const v = server?.[`ping_${key}`];
    if (typeof v === 'number' && Number.isFinite(v)) vals.push(v);
  }
  if (!vals.length) return Number.POSITIVE_INFINITY;
  return vals.reduce((a, b) => a + b, 0) / vals.length;
}

export function formatPriceInfo(server) {
  const raw = server?.price;
  if (raw === undefined || raw === null || String(raw).trim() === '') {
    return { kind: 'unset' };
  }
  const str = String(raw).trim();
  if (str === '0' || str === '-1') {
    return { kind: 'free' };
  }
  const num = Number(str);
  if (!Number.isFinite(num) || num < 0) {
    return { kind: 'unset' };
  }
  return {
    kind: 'paid',
    amount: num,
    currency: server?.currency || '¥',
    cycle: server?.billing_cycle || 'month'
  };
}

export function osIconFilename(osStr) {
  const low = String(osStr || '').toLowerCase();
  if (low.includes('armbian')) return 'os-armbian.png';
  if (low.includes('proxmox') || low.includes('pve')) return 'os-proxmox.ico';
  if (low.includes('synology') || low.includes('dsm')) return 'os-synology.ico';
  if (low.includes('mint')) return 'os-mint.svg';
  if (low.includes('openwrt')) return 'os-openwrt.svg';
  if (low.includes('ubuntu')) return 'os-ubuntu.svg';
  if (low.includes('debian')) return 'os-debian.svg';
  if (low.includes('alma')) return 'os-alma.svg';
  if (low.includes('centos')) return 'os-centos.svg';
  if (low.includes('alpine')) return 'os-alpine.webp';
  if (low.includes('suse')) return 'os-openSUSE.svg';
  if (low.includes('rocky')) return 'os-rocky.svg';
  if (low.includes('fedora')) return 'os-fedora.svg';
  if (low.includes('arch')) return 'os-arch.svg';
  if (low.includes('windows')) return 'os-windows.svg';
  if (low.includes('redhat') || low.includes('red hat') || low.includes('rhel')) return 'os-redhat.svg';
  if (low.includes('oracle')) return 'os-oracle.svg';
  if (low.includes('alibaba') || low.includes('alinux')) return 'os-alibaba.svg';
  if (low.includes('macos') || low.includes('darwin')) return 'os-macos.svg';
  if (low.includes('gentoo')) return 'os-gentoo.svg';
  if (low.includes('nix')) return 'os-nix.svg';
  return 'os-unknown.svg';
}

export function parseTags(tags) {
  if (!tags) return [];
  if (Array.isArray(tags)) return tags.map((x) => String(x).trim()).filter(Boolean);
  return String(tags)
    .split(',')
    .map((x) => x.trim())
    .filter(Boolean);
}

export function fmtExpireDays(expireDate, nowTs = Date.now()) {
  if (!expireDate) return null;
  const ts = Date.parse(expireDate);
  if (!Number.isFinite(ts)) return null;
  return Math.ceil((ts - Number(nowTs || Date.now())) / 86400000);
}

export function formatBillingCycle(cycle, lang = 'zh', asPeriod = false) {
  const c = String(cycle || '').trim().toLowerCase();
  const isEn = lang === 'en';
  if (asPeriod) {
    const mapZh = {
      month: '按月',
      monthly: '按月',
      quarter: '按季',
      quarterly: '按季',
      half_year: '按半年',
      semiannual: '按半年',
      year: '按年',
      yearly: '按年',
      annual: '按年',
      two_year: '两年付',
      biennial: '两年付',
      three_year: '三年付',
      triennial: '三年付',
      onetime: '一次性',
      one_time: '一次性',
    };
    const mapEn = {
      month: 'Monthly',
      monthly: 'Monthly',
      quarter: 'Quarterly',
      quarterly: 'Quarterly',
      half_year: 'Semi-annual',
      semiannual: 'Semi-annual',
      year: 'Yearly',
      yearly: 'Yearly',
      annual: 'Yearly',
      two_year: '2-Year',
      biennial: '2-Year',
      three_year: '3-Year',
      triennial: '3-Year',
      onetime: 'One-time',
      one_time: 'One-time',
    };
    return (isEn ? mapEn[c] : mapZh[c]) || '';
  }
  const slashZh = {
    month: '/月',
    monthly: '/月',
    quarter: '/季',
    quarterly: '/季',
    half_year: '/半年',
    semiannual: '/半年',
    year: '/年',
    yearly: '/年',
    annual: '/年',
    two_year: '/2年',
    biennial: '/2年',
    three_year: '/3年',
    triennial: '/3年',
    onetime: ' 一次性',
    one_time: ' 一次性',
  };
  const slashEn = {
    month: '/mo',
    monthly: '/mo',
    quarter: '/qtr',
    quarterly: '/qtr',
    half_year: '/6mo',
    semiannual: '/6mo',
    year: '/yr',
    yearly: '/yr',
    annual: '/yr',
    two_year: '/2yr',
    biennial: '/2yr',
    three_year: '/3yr',
    triennial: '/3yr',
    onetime: ' One-time',
    one_time: ' One-time',
  };
  return (isEn ? slashEn[c] : slashZh[c]) || (c ? `/${c}` : '');
}

export function fmtExpireDateStr(expireDate) {
  if (!expireDate) return '';
  const str = String(expireDate).trim();
  const m = str.match(/^(\d{4}-\d{2}-\d{2})/);
  if (m) return m[1];
  const ts = Date.parse(str);
  if (!Number.isFinite(ts)) return '';
  const d = new Date(ts);
  const y = d.getFullYear();
  const mo = String(d.getMonth() + 1).padStart(2, '0');
  const da = String(d.getDate()).padStart(2, '0');
  return `${y}-${mo}-${da}`;
}
