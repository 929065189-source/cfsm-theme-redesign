/**
 * 5-Level Semantic Status Color System (M7/M9):
 *   .status-good   (Light #1d7a4c / Dark #4ade80)
 *   .status-normal (Light #285f94 / Dark #60a5fa)
 *   .status-warn   (Light #b86414 / Dark #fbbf24)
 *   .status-danger (Light #c23b2b / Dark #f87171)
 *   .status-muted  (Light #78746b / Dark #8f8b82)
 */

export const STATUS_CSS_VAR = {
  'status-good': 'var(--status-good)',
  'status-normal': 'var(--status-normal)',
  'status-warn': 'var(--status-warn)',
  'status-danger': 'var(--status-danger)',
  'status-muted': 'var(--status-muted)',
};

export function statusColorVar(cls) {
  return STATUS_CSS_VAR[cls] || 'var(--text-primary)';
}

/**
 * 4-Tier Semantic Resource Utilization Classification (M10):
 *   < 35%      -> status-good   (emerald)
 *   35%..64%   -> status-normal (indigo/blue)
 *   65%..84%   -> status-warn   (amber)
 *   >= 85%     -> status-danger (crimson)
 */
export function statusClassResource(pct, isOnline = true) {
  if (!isOnline) return 'status-muted';
  const n = Number(pct);
  if (!Number.isFinite(n)) return 'status-muted';
  if (n >= 85) return 'status-danger';
  if (n >= 65) return 'status-warn';
  if (n >= 35) return 'status-normal';
  return 'status-good';
}

export function statusClassPct(pct, warnAt = 60, dangerAt = 85, isOnline = true) {
  if (!isOnline) return 'status-muted';
  const n = Number(pct);
  if (!Number.isFinite(n)) return 'status-muted';
  if (n >= dangerAt) return 'status-danger';
  if (n >= warnAt) return 'status-warn';
  return 'status-good';
}

/**
 * 5-Tier Monthly Traffic Quota Classification (M9):
 *   < 50%          -> tier-safe  (status-good)
 *   50% <= p < 80% -> tier-50    (status-normal)
 *   80% <= p < 90% -> tier-80    (status-warn)
 *   90% <= p < 100%-> tier-90    (status-danger)
 *   >= 100%        -> tier-100   (status-danger, inverted critical)
 */
export function getQuotaTier(pct, isOnline = true) {
  const n = Number(pct);
  if (!Number.isFinite(n) || n < 0) {
    return {
      tier: 'tier-safe',
      statusClass: isOnline ? 'status-good' : 'status-muted',
      badgeKey: 'quotaTierSafe',
      barColorVar: isOnline ? 'var(--status-good)' : 'var(--status-muted)',
      level: 0,
    };
  }
  if (n >= 100) {
    return {
      tier: 'tier-100',
      statusClass: 'status-danger',
      badgeKey: 'quotaTier100',
      barColorVar: 'var(--status-danger)',
      level: 4,
    };
  }
  if (n >= 90) {
    return {
      tier: 'tier-90',
      statusClass: 'status-danger',
      badgeKey: 'quotaTier90',
      barColorVar: 'var(--quota-90-bar, var(--status-danger))',
      level: 3,
    };
  }
  if (n >= 80) {
    return {
      tier: 'tier-80',
      statusClass: 'status-warn',
      badgeKey: 'quotaTier80',
      barColorVar: 'var(--status-warn)',
      level: 2,
    };
  }
  if (n >= 50) {
    return {
      tier: 'tier-50',
      statusClass: 'status-normal',
      badgeKey: 'quotaTier50',
      barColorVar: 'var(--status-normal)',
      level: 1,
    };
  }
  return {
    tier: 'tier-safe',
    statusClass: isOnline ? 'status-good' : 'status-muted',
    badgeKey: 'quotaTierSafe',
    barColorVar: isOnline ? 'var(--status-good)' : 'var(--status-muted)',
    level: 0,
  };
}

export function statusClassQuota(pct, isOnline = true) {
  return getQuotaTier(pct, isOnline).statusClass;
}

export function classifyPingTier(ms, isOnline = true) {
  if (!isOnline) return { tier: 'muted', statusClass: 'status-muted', tierKey: 'offline' };
  if (ms === null) return { tier: 'danger', statusClass: 'status-danger', tierKey: 'threeNetTierBad' };
  if (ms === undefined || !Number.isFinite(Number(ms))) {
    return { tier: 'muted', statusClass: 'status-muted', tierKey: 'threeNetUnsampled' };
  }
  const v = Number(ms);
  if (v > 200) return { tier: 'danger', statusClass: 'status-danger', tierKey: 'threeNetTierBad' };
  if (v >= 100) return { tier: 'warn', statusClass: 'status-warn', tierKey: 'threeNetTierHigh' };
  return { tier: 'good', statusClass: 'status-good', tierKey: 'threeNetTierGood' };
}

export function statusClassPing(pingState, isOnline = true) {
  if (!isOnline || !pingState) return 'status-muted';
  if (pingState.state === 'timeout') return 'status-danger';
  if (pingState.state !== 'value') return 'status-muted';
  return classifyPingTier(pingState.value, true).statusClass;
}

export function statusClassPingValue(ms, isOnline = true) {
  return classifyPingTier(ms, isOnline).statusClass;
}

export function classifyLossTier(lossPct, isOnline = true) {
  if (!isOnline) return { tier: 'muted', statusClass: 'status-muted', tierKey: 'offline' };
  if (lossPct === null) return { tier: 'danger', statusClass: 'status-danger', tierKey: 'threeNetTierBad' };
  if (lossPct === undefined || !Number.isFinite(Number(lossPct))) {
    return { tier: 'muted', statusClass: 'status-muted', tierKey: 'threeNetUnsampled' };
  }
  const v = Number(lossPct);
  if (v > 15) return { tier: 'danger', statusClass: 'status-danger', tierKey: 'threeNetTierBad' };
  if (v > 0) return { tier: 'warn', statusClass: 'status-warn', tierKey: 'threeNetTierHigh' };
  return { tier: 'good', statusClass: 'status-good', tierKey: 'threeNetTierGood' };
}

export function statusClassLoss(lossState, isOnline = true) {
  if (!isOnline || !lossState) return 'status-muted';
  if (lossState.state === 'timeout') return 'status-danger';
  if (lossState.state !== 'value') return 'status-muted';
  return classifyLossTier(lossState.value, true).statusClass;
}

export function statusClassLossValue(lossPct, isOnline = true) {
  return classifyLossTier(lossPct, isOnline).statusClass;
}

export function statusClassLoad(load1, cores = 1, isOnline = true) {
  if (!isOnline) return 'status-muted';
  const l = Number(load1);
  if (!Number.isFinite(l)) return 'status-muted';
  const ratio = l / Math.max(1, Number(cores) || 1);
  if (ratio >= 1.0) return 'status-danger';
  if (ratio >= 0.7) return 'status-warn';
  if (ratio >= 0.35) return 'status-normal';
  return 'status-good';
}

export function statusClassExpire(daysLeft) {
  if (daysLeft === null || daysLeft === undefined || !Number.isFinite(Number(daysLeft))) {
    return 'status-muted';
  }
  const d = Number(daysLeft);
  if (d <= 7) return 'status-danger';
  if (d <= 30) return 'status-warn';
  return 'status-good';
}

export function statusClassSpeed(bps, dir = 'down', isOnline = true) {
  if (!isOnline || !Number.isFinite(Number(bps)) || Number(bps) <= 0) {
    return 'status-muted';
  }
  return dir === 'up' ? 'status-normal' : 'status-good';
}

export function signalLevel(pingState, lossState, isOnline = true) {
  if (!isOnline || !pingState) {
    return { bars: 0, cls: 'status-muted', disconnected: true };
  }
  if (pingState.state === 'timeout') {
    return { bars: 0, cls: 'status-danger', disconnected: true };
  }
  const lossVal = lossState?.state === 'value' ? Number(lossState.value) : 0;
  const pingVal = pingState?.state === 'value' ? Number(pingState.value) : 0;
  if (lossVal > 15 || pingVal > 200) {
    return { bars: 1, cls: 'status-danger', disconnected: false };
  }
  if (lossVal > 0 || pingVal >= 100) {
    return { bars: 2, cls: 'status-warn', disconnected: false };
  }
  return { bars: 4, cls: 'status-good', disconnected: false };
}
