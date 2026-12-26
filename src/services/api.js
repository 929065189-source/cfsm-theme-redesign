import { ALLOWED_HISTORY_HOURS } from '../utils/format.js';
import { requestJson } from './http.js';

export function apiGetConfig(baseUrl, { turnstileToken = '', skipTurnstileHeader = false, allow403 = false } = {}) {
  return requestJson(baseUrl, '/api/config', {
    method: 'GET',
    turnstileToken,
    skipTurnstileHeader,
    allow401: true,
    allow403
  });
}

export function apiGetServers(baseUrl) {
  return requestJson(baseUrl, '/api/servers', { method: 'GET' });
}

export function apiGetServer(baseUrl, id, { allow401 = false } = {}) {
  const q = new URLSearchParams({ id: String(id) }).toString();
  return requestJson(baseUrl, `/api/server?${q}`, { method: 'GET', allow401 });
}

export function apiGetHistoryAll(baseUrl, id, hours = 0.167) {
  const numHours = Number(hours);
  if (!ALLOWED_HISTORY_HOURS.includes(numHours)) {
    throw new Error(`Invalid history hours: ${hours}`);
  }
  const q = new URLSearchParams({ id: String(id), hours: String(numHours) }).toString();
  return requestJson(baseUrl, `/api/history/all?${q}`, {
    method: 'GET',
    allow401: numHours > 24
  });
}

export function apiSaveThemeOptions(baseUrl, themeOptions) {
  if (!themeOptions || typeof themeOptions !== 'object' || Array.isArray(themeOptions)) {
    throw new Error('invalidThemeOptionsFormat');
  }
  return requestJson(baseUrl, '/api/theme_options', {
    method: 'POST',
    body: { theme_options: themeOptions },
    allow401: true
  });
}
