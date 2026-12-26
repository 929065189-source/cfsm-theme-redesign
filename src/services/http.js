import { getAdminUrl, isSameOriginAsPage } from './apiBase.js';

export const JWT_STORAGE_KEY = 'jwt_token';
export const TURNSTILE_VERIFIED_KEY = 'cfsm_turnstile_verified';

const WHITELIST_PATHS = [
  '/api/config',
  '/api/servers',
  '/api/server',
  '/api/history/all',
  '/api/theme_options'
];

export class HttpError extends Error {
  constructor(status, message, body = null) {
    super(message || `HTTP ${status}`);
    this.name = 'HttpError';
    this.status = status;
    this.body = body;
  }
}

const authHooks = {
  turnstileEnabled: false,
  redirectingToAdmin: false,
  onTurnstileRequired: null
};

export function configureHttpAuth({ turnstileEnabled, onTurnstileRequired } = {}) {
  if (typeof turnstileEnabled === 'boolean') {
    authHooks.turnstileEnabled = turnstileEnabled;
  }
  if (typeof onTurnstileRequired === 'function') {
    authHooks.onTurnstileRequired = onTurnstileRequired;
  }
}

export function getJwtToken() {
  try {
    return localStorage.getItem(JWT_STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

export function clearJwtToken() {
  try {
    localStorage.removeItem(JWT_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}

export function getTurnstileVerified() {
  try {
    return localStorage.getItem(TURNSTILE_VERIFIED_KEY) || '';
  } catch {
    return '';
  }
}

export function setTurnstileVerified(value) {
  try {
    if (value) localStorage.setItem(TURNSTILE_VERIFIED_KEY, String(value));
  } catch {
    // ignore
  }
}

export function clearTurnstileVerified() {
  try {
    localStorage.removeItem(TURNSTILE_VERIFIED_KEY);
  } catch {
    // ignore
  }
}

export function redirectToAdminOnce() {
  if (authHooks.redirectingToAdmin || typeof window === 'undefined') return;
  authHooks.redirectingToAdmin = true;
  window.location.assign(getAdminUrl());
}

function assertWhitelistedPath(path) {
  const pathname = path.split('?')[0];
  if (!WHITELIST_PATHS.includes(pathname)) {
    throw new Error(`Blocked non-whitelisted API path: ${pathname}`);
  }
}

export async function requestJson(baseUrl, path, options = {}) {
  assertWhitelistedPath(path);
  const {
    method = 'GET',
    body,
    turnstileToken = '',
    allow401 = false,
    allow403 = false,
    skipTurnstileHeader = false,
    signal
  } = options;

  const headers = {};
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  const jwt = getJwtToken();
  if (jwt) {
    headers['Authorization'] = `Bearer ${jwt}`;
  }

  if (!skipTurnstileHeader) {
    if (turnstileToken) {
      headers['X-Turnstile-Token'] = turnstileToken;
    } else if (authHooks.turnstileEnabled) {
      const verified = getTurnstileVerified();
      if (verified) {
        headers['X-Turnstile-Verified'] = verified;
      }
    }
  }

  const url = baseUrl ? `${baseUrl}${path}` : path;
  const sameOrigin = !baseUrl || isSameOriginAsPage(baseUrl);

  const res = await fetch(url, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
    credentials: sameOrigin ? 'same-origin' : 'omit',
    signal
  });

  let data = null;
  const text = await res.text();
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = { raw: text };
    }
  }

  if (res.status === 401) {
    if (!allow401) {
      clearJwtToken();
      redirectToAdminOnce();
    }
    throw new HttpError(401, data?.error || data?.message || 'Unauthorized', data);
  }

  if (res.status === 403) {
    clearTurnstileVerified();
    if (!allow403 && typeof authHooks.onTurnstileRequired === 'function') {
      authHooks.onTurnstileRequired();
    }
    throw new HttpError(403, data?.error || data?.message || 'Turnstile verification required', data);
  }

  if (!res.ok) {
    throw new HttpError(res.status, data?.error || data?.message || `HTTP ${res.status}`, data);
  }

  return data;
}
