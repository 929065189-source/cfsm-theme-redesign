const VALID_ID_RE = /^[A-Za-z0-9._:-]{1,64}$/;

function stripTrailingSlash(url) {
  return String(url || '').trim().replace(/\/+$/, '');
}

export function getApiBases() {
  if (typeof document !== 'undefined') {
    const meta = document.querySelector('meta[name="apiBase"]');
    const content = meta?.getAttribute('content')?.trim();
    if (content) {
      const list = content
        .split(',')
        .map(stripTrailingSlash)
        .filter(Boolean);
      if (list.length > 0) {
        return Array.from(new Set(list));
      }
    }
  }
  if (typeof window !== 'undefined' && window.location?.origin) {
    return [stripTrailingSlash(window.location.origin)];
  }
  return [''];
}

export function getPrimaryApiBase() {
  return getApiBases()[0] || '';
}

export function isSameOriginAsPage(baseUrl) {
  if (typeof window === 'undefined' || !baseUrl) return true;
  try {
    return new URL(baseUrl, window.location.origin).origin === window.location.origin;
  } catch {
    return true;
  }
}

export function isCrossOriginMode() {
  const primary = getPrimaryApiBase();
  return Boolean(primary && !isSameOriginAsPage(primary));
}

export function getAdminUrl() {
  if (isCrossOriginMode()) {
    return `${getPrimaryApiBase()}/admin#/admin`;
  }
  return '/admin#/admin';
}

export function resolveStaticIconUrl(relativePath, sourceApiBase) {
  const cleanPath = relativePath.startsWith('/') ? relativePath : `/${relativePath}`;
  if (sourceApiBase && !isSameOriginAsPage(sourceApiBase)) {
    return `${stripTrailingSlash(sourceApiBase)}${cleanPath}`;
  }
  if (isCrossOriginMode()) {
    return `${getPrimaryApiBase()}${cleanPath}`;
  }
  return cleanPath;
}

export function getStaticBackgroundMeta() {
  if (typeof document === 'undefined') return '';
  return document.querySelector('meta[name="backgroundImage"]')?.getAttribute('content')?.trim() || '';
}

export function buildWsUrl(baseUrl, params = {}, jwtToken = '') {
  const resolved = new URL('/api/ws', baseUrl || window.location.origin);
  resolved.protocol = resolved.protocol === 'https:' ? 'wss:' : 'ws:';
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== '') {
      resolved.searchParams.set(k, String(v));
    }
  }
  const sameHost = typeof window !== 'undefined' && resolved.host === window.location.host;
  if (!sameHost && jwtToken) {
    resolved.searchParams.set('token', jwtToken);
  }
  return resolved.toString();
}

export function sanitizeSubscribeIds(ids) {
  if (!Array.isArray(ids)) return [];
  const out = [];
  const seen = new Set();
  for (const raw of ids) {
    const id = String(raw || '').trim();
    if (!id || seen.has(id) || !VALID_ID_RE.test(id)) continue;
    seen.add(id);
    out.push(id);
    if (out.length >= 500) break;
  }
  return out;
}
