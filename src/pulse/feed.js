import { ref, shallowRef, computed, watch, onUnmounted } from "vue";
import {
  addSample,
  periods,
  numeric,
  stamp,
  ratePoint,
  liveSpeed,
  isOnline,
} from "./metrics.js";
import {
  demoConfig,
  demoFleet,
  demoSys,
  demoHistory,
  step,
  simulate,
} from "./demo.js";
import { buildWsUrl, getAdminUrl, getPrimaryApiBase, sanitizeSubscribeIds } from '../services/apiBase.js';
import {
  requestJson,
  getJwtToken,
  clearJwtToken,
  configureHttpAuth,
  getTurnstileVerified,
  setTurnstileVerified,
  clearTurnstileVerified,
  redirectToAdminOnce,
} from '../services/http.js';
export const demo = new URLSearchParams(location.search).has('demo');
const api = getPrimaryApiBase();
export const manage = getAdminUrl();
import { linkRows, overviewRows, mergeWindow, summarize } from "./windows.js";

const on = (v) => v === true || v === "true";

export function useFeed(id) {
  const cfg = ref({}),
    sys = ref({}),
    fleet = shallowRef([]),
    stats = ref({}),
    regions = ref({}),
    history = shallowRef([]),
    trail = shallowRef([]),
    hours = ref(6),
    linkStats = shallowRef({}),
    error = ref(""),
    historyError = ref(""),
    state = ref("starting"),
    last = ref(0),
    now = ref(Date.now()),
    paused = ref(false),
    expired = ref(false),
    loading = ref(false),
    // "turnstile" shows the check, "login" leaves for the admin sign-in.
    gate = ref("");
  let session = 0,
    conn,
    flush,
    retry,
    ttl,
    tick,
    guard,
    configRequest,
    abort,
    home = [],
    historySeq = 0;
  const get = async (path, signal) => {
    try {
      return await requestJson(api, path, { signal, allow401: true, allow403: true });
    } catch (e) {
      if (e.status) throw new Error(String(e.status));
      throw e;
    }
  };
  // The four combinations of private sites and Turnstile are driven only by
  // /api/config. A verified check is cached, so a reload does not repeat it.
  async function readConfig() {
    const cached = getTurnstileVerified();
    configureHttpAuth({ turnstileEnabled: !!cached });
    try {
      return await get("/api/config");
    } catch (e) {
      if (e.message !== "403" || !cached) throw e;
      clearTurnstileVerified();
      return get("/api/config");
    }
  }
  function login() {
    clearJwtToken();
    gate.value = "login";
    state.value = "paused";
    redirectToAdminOnce();
  }
  function challenge() {
    clearTurnstileVerified();
    gate.value = "turnstile";
    state.value = "paused";
  }
  function admitted(c) {
    const required = on(c.turnstile_enabled);
    configureHttpAuth({ turnstileEnabled: required });
    if (c.turnstile_verified) setTurnstileVerified(c.turnstile_verified);
    if (!on(c.is_public) && !on(c.authorization)) return login();
    if (required && !c.verified && !c.turnstile_verified) return challenge();
    gate.value = "";
    return true;
  }
  async function verify(turnstileToken) {
    const c = await requestJson(api, "/api/config", {
      turnstileToken,
      allow401: true,
      allow403: true,
    });
    if (!c.verified && !c.turnstile_verified) return false;
    configRequest = Promise.resolve(c);
    start();
    return true;
  }
  let lastSummary = 0;
  const pendingLinks = new Map();
  const requests = new Map();
  function readHistory(server, h, end) {
    const key = `${server.id}/${h}`;
    if (requests.has(key)) return requests.get(key);
    const pending = (async () => {
      const data = demo
        ? demoHistory(server.id, h, Math.min(end, stamp(server.last_updated)))
        : await get(
            `/api/history/all?id=${encodeURIComponent(server.id)}&hours=${h}`,
            abort.signal,
          );
      const rows = Array.isArray(data) ? data : data.history;
      if (!Array.isArray(rows)) throw Error("Invalid history");
      return rows
        .slice()
        .sort((a, b) => stamp(a.timestamp) - stamp(b.timestamp));
    })().finally(() => {
      if (requests.get(key) === pending) requests.delete(key);
    });
    requests.set(key, pending);
    return pending;
  }
  // No REST requests here. The dashboard only has its overview and WS samples.
  // On a detail page reuse the history already requested for that server.
  function refreshLinks(token, initial = true, detailRows = []) {
    if (token !== session || sys.value.show_three_net_details !== true) return;
    const end = Date.now();
    lastSummary = end;
    const next = { ...linkStats.value };
    for (const s of fleet.value) {
      const key = s.id;
      if (demo) {
        const rows = demoHistory(key, 48, Math.min(end, stamp(s.last_updated)));
        next[key] = Object.fromEntries(
          [6, 48].map((h) => [h, summarize(linkRows(rows, h, end), h, end)]),
        );
        continue;
      }
      const storeKey = `pulse:links:v1:${api}:${key}`;
      const publicSession = !getJwtToken();
      let older = next[key]?.[48]?.rows;
      if (!older && publicSession) {
        try {
          const cache = JSON.parse(localStorage.getItem(storeKey));
          if (Array.isArray(cache)) older = linkRows(cache, 48, end);
        } catch {
          /* Cache is optional. */
        }
      }
      const incoming = [
        ...(initial ? overviewRows(s, end) : []),
        ...(pendingLinks.get(key) || []),
        ...detailRows,
      ];
      const rows = mergeWindow(older || [], incoming, end);
      let persisted = next[key]?.persisted || false;
      if (publicSession && rows.length && incoming.length) {
        try {
          localStorage.setItem(storeKey, JSON.stringify(rows));
          persisted = true;
        } catch {
          persisted = false;
        }
      }
      next[key] = {
        6: summarize(linkRows(rows, 6, end), 6, end),
        48: summarize(rows, 48, end),
        local: true,
        persisted,
        locked: next[key]?.locked,
      };
    }
    pendingLinks.clear();
    linkStats.value = next;
  }
  const totals = computed(() => {
    const sum = (k) =>
      fleet.value.length && fleet.value.every((s) => numeric(s[k]))
        ? fleet.value.reduce((n, s) => n + s[k], 0)
        : undefined;
    return {
      up: liveSpeed(fleet.value, now.value, "net_out_speed"),
      down: liveSpeed(fleet.value, now.value, "net_in_speed"),
      tx: sum("net_tx") ?? stats.value.globalNetTx,
      rx: sum("net_rx") ?? stats.value.globalNetRx,
    };
  });
  function record(at) {
    last.value = at;
    now.value = Date.now();
    if (!id.value)
      trail.value = [
        ...trail.value.slice(-59),
        { timestamp: at, ...totals.value },
      ];
    else if (!loading.value && !historyError.value && fleet.value.length) {
      const row = fleet.value[0],
        span = hours.value * 36e5;
      const kept = history.value.filter(
        (p) => stamp(p.timestamp) > at - span && stamp(p.timestamp) < at,
      );
      if (
        kept.length > 1 &&
        kept.at(-1)._stream &&
        at - stamp(kept.at(-2).timestamp) < span / 1000
      )
        kept.pop();
      const { __trail, ...values } = row;
      history.value = [...kept, { ...values, timestamp: at, _stream: true }];
    }
  }
  function stop() {
    session++;
    historySeq++;
    abort?.abort();
    requests.clear();
    pendingLinks.clear();
    clearTimeout(flush);
    clearTimeout(retry);
    clearTimeout(ttl);
    clearTimeout(tick);
    clearTimeout(guard);
    if (conn) {
      conn.onclose = null;
      conn.onmessage = null;
      conn.close();
      conn = null;
    }
  }
  async function range(h) {
    if (!id.value || !periods.includes(h)) return;
    const seq = ++historySeq;
    hours.value = h;
    historyError.value = "";
    loading.value = true;
    history.value = [];
    try {
      const data = await readHistory(fleet.value[0], h, Date.now());
      if (seq !== historySeq) return;
      history.value = data;
      if (!demo && (h === 6 || h === 48)) refreshLinks(session, false, data);
    } catch (e) {
      if (seq === historySeq) {
        historyError.value = e.message;
        const prev = linkStats.value[id.value];
        if (h === 48 && prev && ["401", "403"].includes(e.message))
          linkStats.value = {
            ...linkStats.value,
            [id.value]: { ...prev, locked: true },
          };
      }
    } finally {
      if (seq === historySeq) loading.value = false;
    }
  }
  function subscribe(token, attempt = 0) {
    if (token !== session || document.hidden || paused.value) return;
    const target = id.value || "all",
      ws = new WebSocket(buildWsUrl(api, { subscribe: target }, getJwtToken()));
    conn = ws;
    const pending = new Map();
    let queued = false;
    const stale = () => {
      clearTimeout(guard);
      guard = setTimeout(() => {
        if (token === session) {
          state.value = "stale";
          ws.close();
        }
      }, 90000);
    };
    stale();
    ws.onopen = () => {
      if (token !== session) return;
      state.value = "waiting";
      if (target === "all")
        ws.send(
          JSON.stringify({
            type: "subscribe",
            scope: "all",
            ids: sanitizeSubscribeIds(fleet.value.map((s) => s.id)),
          }),
        );
    };
    ws.onmessage = (e) => {
      if (token !== session) return;
      let m;
      try {
        m = JSON.parse(e.data);
      } catch {
        return;
      }
      if (m.type === "ping") {
        ws.send(JSON.stringify({ type: "pong", ts: Date.now() }));
        return;
      }
      if (m.type !== "batchUpdate" || !Array.isArray(m.updates)) return;
      for (const u of m.updates) {
        const item =
          pending.get(u.serverId) ||
          fleet.value.find((s) => s.id === u.serverId);
        if (!item) continue;
        let next = item;
        for (const sample of u.samples || []) {
          const p = sample.data || sample.payload || sample.metrics;
          if (p && Object.keys(p).length) {
            const ts = sample.ts || m.ts;
            const updated = addSample(next, p, ts);
            if (updated !== next && sys.value.show_three_net_details === true) {
              const rows = linkRows([{ ...p, timestamp: ts }], 48, Date.now());
              if (rows.length)
                pendingLinks.set(item.id, [
                  ...(pendingLinks.get(item.id) || []),
                  ...rows,
                ]);
            }
            next = updated;
          }
        }
        if (next !== item) pending.set(u.serverId, next);
      }
      if (!pending.size || queued) return;
      queued = true;
      flush = setTimeout(() => {
        if (token !== session) return;
        queued = false;
        attempt = 0;
        stale();
        state.value = "live";
        fleet.value = fleet.value.map((s) => pending.get(s.id) || s);
        pending.clear();
        if (Date.now() - lastSummary >= 60000) refreshLinks(token, false);
        record(id.value ? stamp(fleet.value[0].last_updated) : Date.now());
      }, 1000);
    };
    ws.onclose = () => {
      clearTimeout(guard);
      clearTimeout(flush);
      if (token !== session) return;
      state.value = attempt < 5 ? "retry" : "stale";
      if (attempt < 5)
        retry = setTimeout(
          () => subscribe(token, attempt + 1),
          Math.min(30000, 2000 * 2 ** attempt),
        );
    };
  }
  async function start(reset = true) {
    stop();
    if (reset) {
      // Open a node with the readings its card already had, and come back to
      // the last known list. The request below replaces both.
      fleet.value = id.value ? home.filter((s) => s.id === id.value) : home;
      trail.value = [];
      history.value = [];
      hours.value = 6;
      last.value = 0;
      historyError.value = "";
      loading.value = false;
    }
    if (paused.value || document.hidden) {
      state.value = "paused";
      return;
    }
    const token = session,
      at = Date.now();
    abort = new AbortController();
    error.value = "";
    state.value = "starting";
    now.value = at;
    try {
      if (!configRequest)
        configRequest = demo
          ? Promise.resolve(demoConfig)
          : readConfig().catch((e) => {
              configRequest = null;
              throw e;
            });
      cfg.value = await configRequest;
      if (token !== session) return;
      if (demo) {
        const list = demoFleet(at);
        fleet.value = id.value ? list.filter((s) => s.id === id.value) : list;
        if (!fleet.value.length) throw Error("404");
        sys.value = demoSys;
        stats.value = {
          online: list.filter((s) => isOnline(s, at)).length,
          total: list.length,
        };
        regions.value = { HK: 3, SG: 2, US: 6 };
        refreshLinks(token);
        if (id.value) await range(hours.value);
        else
          trail.value = Array.from({ length: 60 }, (_, j) => {
            const ts = at - (59 - j) * 1000,
              items = list.flatMap((s, i) =>
                isOnline(s, at) ? [simulate(i, ts)] : [],
              );
            return {
              timestamp: ts,
              up: items.reduce((a, x) => a + x.net_out_speed, 0),
              down: items.reduce((a, x) => a + x.net_in_speed, 0),
            };
          });
        state.value = "demo";
        last.value = at;
        const animate = () => {
          if (token !== session) return;
          const t = Date.now();
          fleet.value = fleet.value.map((s) => step(s, t));
          if (id.value && !isOnline(fleet.value[0], t)) now.value = t;
          else record(t);
          tick = setTimeout(animate, 1000);
        };
        tick = setTimeout(animate, 1000);
        return;
      }
      if (!admitted(cfg.value)) return;
      const data = await get(
        id.value
          ? "/api/server?id=" + encodeURIComponent(id.value)
          : "/api/servers",
        abort.signal,
      );
      if (token !== session) return;
      const host = data.server || data;
      sys.value = id.value
        ? { ...sys.value, ...host.sysConfig, ...data.sysConfig }
        : data.sysConfig || {};
      fleet.value = id.value
        ? [{ ...host, __trail: [ratePoint(host)] }]
        : data.servers.map((s) => ({
            ...s,
            __trail: [ratePoint(s)],
          }));
      last.value = Date.now();
      now.value = last.value;
      refreshLinks(token);
      if (id.value) range(hours.value);
      else {
        stats.value = { ...data.stats, _at: last.value };
        regions.value = data.regionStats || {};
        record(last.value);
      }
      subscribe(token);
      const minutes = Number(cfg.value.frontend_ws_timeout_minutes);
      if (minutes > 0)
        ttl = setTimeout(() => {
          pause();
          expired.value = true;
        }, minutes * 60000);
    } catch (e) {
      if (token === session) {
        if (!demo && e.message === "401") return login();
        if (e.message === "403" && on(cfg.value.turnstile_enabled))
          return challenge();
        error.value = e.message;
        state.value = "stale";
      }
    }
  }
  function pause() {
    stop();
    paused.value = true;
    state.value = "paused";
  }
  function resume() {
    expired.value = false;
    paused.value = false;
    start(false);
  }
  const visible = () => {
    if (document.hidden) {
      stop();
      state.value = "paused";
    } else if (!paused.value) start(false);
  };
  document.addEventListener("visibilitychange", visible);
  watch(
    id,
    (now, old) => {
      if (now && !old) home = fleet.value;
      paused.value = false;
      expired.value = false;
      start();
    },
    { immediate: true },
  );
  onUnmounted(() => {
    stop();
    document.removeEventListener("visibilitychange", visible);
  });
  return {
    cfg,
    sys,
    fleet,
    stats,
    regions,
    totals,
    trail,
    last,
    now,
    state,
    paused,
    pause,
    resume,
    expired,
    gate,
    verify,
    error,
    history,
    linkStats,
    hours,
    historyError,
    range,
    loading,
  };
}
