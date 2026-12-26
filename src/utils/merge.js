const LINK_KEYS = ['ct', 'cu', 'cm', 'bd', 'node_1', 'node_2', 'node_3', 'node_4'];
const BUCKET_SLIDE_MS = 6 * 60 * 1000;

export function hasValidDiskIo(disk) {
  if (!disk || typeof disk !== 'object' || Array.isArray(disk)) return false;
  const fields = ['read_bps', 'write_bps', 'read_iops', 'write_iops', 'await_ms', 'util'];
  return fields.some((f) => typeof disk[f] === 'number' && Number.isFinite(disk[f]) && disk[f] > 0);
}

export function parseGpuInfo(gpuInfo) {
  if (!gpuInfo) return [];
  let parsed = gpuInfo;
  if (typeof gpuInfo === 'string') {
    const trimmed = gpuInfo.trim();
    if (!trimmed) return [];
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      return [];
    }
  }
  if (!Array.isArray(parsed)) return [];
  return parsed
    .filter((item) => item && typeof item === 'object' && (item.name || item.id !== undefined))
    .map((item, idx) => ({
      id: item.id !== undefined ? String(item.id) : String(idx),
      name: String(item.name || `GPU #${idx}`),
      info: item.info === null || item.info === undefined ? null : Number(item.info)
    }));
}

export function extractSamplePayload(sample) {
  if (!sample || typeof sample !== 'object') return {};
  return sample.data || sample.payload || sample.metrics || {};
}

function toMs(ts) {
  const n = Number(ts || 0);
  if (!Number.isFinite(n) || n <= 0) return 0;
  return n < 1e12 ? n * 1000 : n;
}

function syncTailWindow(list, pointPatch, sampleMs, prevTailMs) {
  if (!Array.isArray(list) || list.length === 0) return { list, tailMs: prevTailMs };
  const arr = list.slice();
  const tail = arr[arr.length - 1];
  const tailObj = tail && typeof tail === 'object' ? tail : {};
  const existingTailMs = toMs(tailObj.ts || tailObj.timestamp || prevTailMs);
  if (existingTailMs > 0 && sampleMs - existingTailMs >= BUCKET_SLIDE_MS) {
    arr.push({ ...tailObj, ...pointPatch, ts: sampleMs });
    if (arr.length > list.length) arr.shift();
    return { list: arr, tailMs: sampleMs };
  }
  arr[arr.length - 1] = { ...tailObj, ...pointPatch, ts: existingTailMs || sampleMs };
  return { list: arr, tailMs: existingTailMs || sampleMs };
}

export function mergeServerIncremental(existing, patch, sampleTs) {
  if (!patch || typeof patch !== 'object') return existing;
  const next = { ...existing };
  const pingPatch = {};
  const lossPatch = {};
  let hasPingPatch = false;
  let hasLossPatch = false;

  for (const [key, val] of Object.entries(patch)) {
    if (val === undefined) continue;
    if (key === 'disk') {
      if (hasValidDiskIo(val)) {
        next.disk = { ...val };
      }
      continue;
    }
    if (key === 'gpu_info') {
      if (val !== null && val !== '') {
        next.gpu_info = val;
      }
      continue;
    }
    if ((key === 'ping' || key === 'loss') && Array.isArray(existing?.[key]) && existing[key].length > 0 && (!Array.isArray(val) || val.length < existing[key].length)) {
      continue;
    }
    next[key] = val;

    if (key.startsWith('ping_')) {
      const k = key.slice(5);
      if (LINK_KEYS.includes(k) && val !== false) {
        pingPatch[k] = val === null ? null : Number(val);
        hasPingPatch = true;
      }
    } else if (key.startsWith('loss_')) {
      const k = key.slice(5);
      if (LINK_KEYS.includes(k) && val !== false) {
        lossPatch[k] = val === null ? null : Number(val);
        hasLossPatch = true;
      }
    }
  }

  const patchMs = toMs(sampleTs || patch.last_updated || patch.timestamp);
  const prevMs = toMs(existing?.last_updated || existing?.timestamp);
  const effectiveTs = patchMs > 0 ? Math.max(prevMs, patchMs) : Math.max(prevMs, Date.now());
  next.last_updated = effectiveTs;
  next.timestamp = effectiveTs;

  if (Date.now() - effectiveTs < 5 * 60 * 1000) {
    next.is_online = true;
  }

  if (hasPingPatch) {
    if (Array.isArray(next.ping) && next.ping.length > 0) {
      const res = syncTailWindow(next.ping, pingPatch, effectiveTs, next._pingTailTs);
      next.ping = res.list;
      next._pingTailTs = res.tailMs;
    } else {
      next.ping = [{ ...pingPatch, ts: effectiveTs }];
      next._pingTailTs = effectiveTs;
    }
  }
  if (hasLossPatch) {
    if (Array.isArray(next.loss) && next.loss.length > 0) {
      const res = syncTailWindow(next.loss, lossPatch, effectiveTs, next._lossTailTs);
      next.loss = res.list;
      next._lossTailTs = res.tailMs;
    } else {
      next.loss = [{ ...lossPatch, ts: effectiveTs }];
      next._lossTailTs = effectiveTs;
    }
  }

  return next;
}
