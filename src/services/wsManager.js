import { buildWsUrl, sanitizeSubscribeIds } from './apiBase.js';
import { getJwtToken } from './http.js';
import { extractSamplePayload, mergeServerIncremental } from '../utils/merge.js';

const BACKOFF_MS = [1000, 2000, 4000, 8000, 16000, 30000];
const MAX_RETRIES = 8;
const THROTTLE_INTERVAL_MS = 1000;

export class WsManager {
  constructor() {
    this.mode = null; // 'dashboard' | 'detail'
    this.connections = new Map();
    this.pendingUpdates = new Map();
    this.flushTimer = null;
    this.timeoutTimer = null;
    this.timeoutMinutes = 0;
    this.pausedByVisibility = false;
    this.pausedByTimeout = false;
    this.declinedReconnect = false;
    this.callbacks = {
      onFlush: null,
      onStatusChange: null,
      onTimeout: null
    };
    this.lastTargets = null;
    this.status = 'idle';
  }

  setCallbacks(callbacks = {}) {
    this.callbacks = { ...this.callbacks, ...callbacks };
  }

  setTimeoutMinutes(minutes) {
    const m = Number(minutes);
    this.timeoutMinutes = Number.isFinite(m) && m > 0 ? m : 0;
  }

  _emitStatus(status) {
    if (this.status === status) return;
    this.status = status;
    this.callbacks.onStatusChange?.(status);
  }

  _clearTimeoutTimer() {
    if (this.timeoutTimer) {
      clearTimeout(this.timeoutTimer);
      this.timeoutTimer = null;
    }
  }

  _startTimeoutTimer() {
    this._clearTimeoutTimer();
    if (this.timeoutMinutes <= 0) return;
    this.timeoutTimer = setTimeout(() => {
      this.pausedByTimeout = true;
      this._closeAllSocketsOnly();
      this._emitStatus('timeout');
      this.callbacks.onTimeout?.();
    }, this.timeoutMinutes * 60 * 1000);
  }

  _clearFlushTimer() {
    if (this.flushTimer) {
      clearTimeout(this.flushTimer);
      this.flushTimer = null;
    }
  }

  _scheduleFlush() {
    if (this.flushTimer) return;
    this.flushTimer = setTimeout(() => {
      this.flushTimer = null;
      if (this.pendingUpdates.size === 0) return;
      const batch = new Map(this.pendingUpdates);
      this.pendingUpdates.clear();
      this.callbacks.onFlush?.(batch);
    }, THROTTLE_INTERVAL_MS);
  }

  _enqueueBatchUpdate(msg) {
    if (!msg || msg.type !== 'batchUpdate' || !Array.isArray(msg.updates)) return;
    for (const u of msg.updates) {
      const serverId = u?.serverId;
      if (!serverId) continue;
      const samples = Array.isArray(u.samples) ? u.samples : [];
      if (samples.length === 0) continue;
      const prev = this.pendingUpdates.get(serverId) || { patch: {}, ts: 0 };
      let merged = prev.patch;
      let latestTs = prev.ts;
      for (const s of samples) {
        const raw = extractSamplePayload(s);
        const ts = typeof s?.ts === 'number' ? s.ts : Number(msg.ts || Date.now());
        merged = mergeServerIncremental(merged, raw, ts);
        if (ts > latestTs) latestTs = ts;
      }
      this.pendingUpdates.set(serverId, { patch: merged, ts: latestTs });
    }
    this._scheduleFlush();
  }

  _closeAllSocketsOnly() {
    this._clearFlushTimer();
    this.pendingUpdates.clear();
    for (const entry of this.connections.values()) {
      if (entry.retryTimer) {
        clearTimeout(entry.retryTimer);
        entry.retryTimer = null;
      }
      if (entry.ws) {
        entry.ws.onopen = null;
        entry.ws.onmessage = null;
        entry.ws.onerror = null;
        entry.ws.onclose = null;
        try {
          entry.ws.close(1000, 'client_close');
        } catch {
          // ignore
        }
        entry.ws = null;
      }
    }
    this.connections.clear();
  }

  disconnect() {
    this._clearTimeoutTimer();
    this._closeAllSocketsOnly();
    this.mode = null;
    this.lastTargets = null;
    this.pausedByVisibility = false;
    this.pausedByTimeout = false;
    this._emitStatus('idle');
  }

  connectDashboard(baseToIdsMap) {
    this._closeAllSocketsOnly();
    this.mode = 'dashboard';
    this.lastTargets = { baseToIdsMap: new Map(baseToIdsMap) };
    this.pausedByVisibility = false;
    this.pausedByTimeout = false;
    this.declinedReconnect = false;

    if (typeof document !== 'undefined' && document.hidden) {
      this.pausedByVisibility = true;
      this._emitStatus('paused');
      return;
    }

    this._openDashboardConnections(this.lastTargets.baseToIdsMap);
    this._startTimeoutTimer();
  }

  connectDetail(baseUrl, serverId) {
    this._closeAllSocketsOnly();
    this.mode = 'detail';
    this.lastTargets = { baseUrl, serverId };
    this.pausedByVisibility = false;
    this.pausedByTimeout = false;
    this.declinedReconnect = false;

    if (typeof document !== 'undefined' && document.hidden) {
      this.pausedByVisibility = true;
      this._emitStatus('paused');
      return;
    }

    this._openSingleConnection(`detail:${serverId}`, baseUrl, { serverId });
    this._startTimeoutTimer();
  }

  _openDashboardConnections(baseToIdsMap) {
    let openedAny = false;
    for (const [baseUrl, ids] of baseToIdsMap.entries()) {
      const cleanIds = sanitizeSubscribeIds(ids);
      if (cleanIds.length === 0) continue;
      openedAny = true;
      this._openSingleConnection(`dash:${baseUrl}`, baseUrl, { ids: cleanIds });
    }
    if (!openedAny) {
      this._emitStatus('idle');
    }
  }

  _openSingleConnection(key, baseUrl, target, retryCount = 0) {
    const isDetail = Boolean(target.serverId);
    const jwt = getJwtToken();
    const url = buildWsUrl(
      baseUrl,
      { subscribe: isDetail ? target.serverId : 'all' },
      jwt
    );

    const entry = {
      ws: null,
      baseUrl,
      ids: target.ids || null,
      serverId: target.serverId || null,
      retryCount,
      retryTimer: null
    };
    this.connections.set(key, entry);
    this._emitStatus(retryCount > 0 ? 'reconnecting' : 'connecting');

    let ws;
    try {
      ws = new WebSocket(url);
    } catch {
      this._scheduleReconnect(key, entry);
      return;
    }
    entry.ws = ws;

    ws.onopen = () => {
      entry.retryCount = 0;
      if (!isDetail && entry.ids) {
        try {
          ws.send(JSON.stringify({ type: 'subscribe', scope: 'all', ids: entry.ids }));
        } catch {
          // ignore
        }
      }
      this._emitStatus('connected');
    };

    ws.onmessage = (ev) => {
      try {
        const msg = JSON.parse(ev.data);
        if (msg.type === 'batchUpdate') {
          this._enqueueBatchUpdate(msg);
        } else if (msg.type === 'ping') {
          ws.send(JSON.stringify({ type: 'pong', ts: Date.now() }));
        }
      } catch {
        // ignore malformed message
      }
    };

    ws.onerror = () => {
      // onclose drives exponential backoff
    };

    ws.onclose = () => {
      if (this.connections.get(key) !== entry) return;
      entry.ws = null;
      if (this.pausedByVisibility || this.pausedByTimeout || this.declinedReconnect) return;
      this._scheduleReconnect(key, entry);
    };
  }

  _scheduleReconnect(key, entry) {
    const nextRetry = entry.retryCount + 1;
    if (nextRetry > MAX_RETRIES) {
      this._emitStatus('failed');
      return;
    }
    const delay = BACKOFF_MS[Math.min(entry.retryCount, BACKOFF_MS.length - 1)];
    this._emitStatus('reconnecting');
    entry.retryTimer = setTimeout(() => {
      if (this.pausedByVisibility || this.pausedByTimeout || this.declinedReconnect) return;
      if (this.connections.get(key) !== entry) return;
      this._openSingleConnection(
        key,
        entry.baseUrl,
        { ids: entry.ids, serverId: entry.serverId },
        nextRetry
      );
    }, delay);
  }

  pauseForVisibility() {
    if (!this.mode) return;
    this.pausedByVisibility = true;
    this._clearTimeoutTimer();
    this._closeAllSocketsOnly();
    if (!this.pausedByTimeout && !this.declinedReconnect) {
      this._emitStatus('paused');
    }
  }

  canResumeOnVisibility() {
    return Boolean(this.mode && !this.pausedByTimeout && !this.declinedReconnect);
  }

  resumeAfterRest(updatedBaseToIdsMap = null) {
    if (!this.canResumeOnVisibility()) return;
    this.pausedByVisibility = false;
    if (this.mode === 'dashboard') {
      const map = updatedBaseToIdsMap || this.lastTargets?.baseToIdsMap;
      if (map) {
        this.lastTargets = { baseToIdsMap: new Map(map) };
        this._openDashboardConnections(this.lastTargets.baseToIdsMap);
        this._startTimeoutTimer();
      }
    } else if (this.mode === 'detail' && this.lastTargets?.serverId) {
      this._openSingleConnection(
        `detail:${this.lastTargets.serverId}`,
        this.lastTargets.baseUrl,
        { serverId: this.lastTargets.serverId }
      );
      this._startTimeoutTimer();
    }
  }

  confirmContinueAfterTimeout() {
    this.pausedByTimeout = false;
    this.declinedReconnect = false;
    this.pausedByVisibility = false;
    if (this.mode === 'dashboard' && this.lastTargets?.baseToIdsMap) {
      this._openDashboardConnections(this.lastTargets.baseToIdsMap);
      this._startTimeoutTimer();
    } else if (this.mode === 'detail' && this.lastTargets?.serverId) {
      this._openSingleConnection(
        `detail:${this.lastTargets.serverId}`,
        this.lastTargets.baseUrl,
        { serverId: this.lastTargets.serverId }
      );
      this._startTimeoutTimer();
    }
  }

  declineAfterTimeout() {
    this.pausedByTimeout = true;
    this.declinedReconnect = true;
    this._clearTimeoutTimer();
    this._closeAllSocketsOnly();
    this._emitStatus('paused');
  }

  manualReconnect() {
    this.confirmContinueAfterTimeout();
  }
}

export const wsManager = new WsManager();
