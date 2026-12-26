import { reactive } from 'vue';
import { apiGetConfig, apiSaveThemeOptions } from '../services/api.js';
import { getPrimaryApiBase, getStaticBackgroundMeta } from '../services/apiBase.js';
import {
  clearJwtToken,
  clearTurnstileVerified,
  configureHttpAuth,
  getJwtToken,
  getTurnstileVerified,
  redirectToAdminOnce,
  setTurnstileVerified,
} from '../services/http.js';
import { ARCHETYPE_LIST, ENERGY_PALETTE } from '../utils/deviceDna.js';

export const DESIGN_LANGUAGE_LIST = ['claude-editorial', 'apple-glass', 'google-m3e'];
export const WORLDVIEW_LIST = ['orbital-deck', 'horology-atelier', 'cyber-reactor'];
export const FX_INTENSITY_LIST = ['high', 'balanced', 'minimal'];
export const PRESET_LIST = ['frosted-glass', 'swiss-paper', 'linear-obsidian', 'cyber-hud'];
export const VIEW_LIST = ['card', 'compact', 'table'];
export const ACCENT_LIST = ['terracotta', 'blue', 'indigo', 'emerald', 'amber', 'rose'];
export const THREE_NET_CYCLES_LIST = [6, 8, 12];

const LEGACY_PRESET_TO_WORLDVIEW = {
  'frosted-glass': 'orbital-deck',
  'linear-obsidian': 'orbital-deck',
  'swiss-paper': 'horology-atelier',
  'cyber-hud': 'cyber-reactor',
};

const WORLDVIEW_TO_LEGACY_PRESET = {
  'orbital-deck': 'frosted-glass',
  'horology-atelier': 'swiss-paper',
  'cyber-reactor': 'cyber-hud',
};

const ENERGY_IDS = new Set(ENERGY_PALETTE.map((e) => e.id));

export const DEFAULT_THEME_OPTIONS = {
  designLanguage: 'claude-editorial',
  worldview: 'orbital-deck',
  fxIntensity: 'balanced',
  preset: 'frosted-glass',
  defaultView: 'card',
  showRegionMap: true,
  cardGlassOpacity: 0.78,
  accentColor: 'terracotta',
  showSecondaryMetrics: false,
  threeNetHistoryCycles: 12,
  nodeProfiles: {},
};

function sanitizeNodeProfiles(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const clean = {};
  for (const [id, entry] of Object.entries(raw)) {
    if (!id || !entry || typeof entry !== 'object' || Array.isArray(entry)) continue;
    const next = {};
    if (entry.archetype && ARCHETYPE_LIST.includes(entry.archetype)) {
      next.archetype = entry.archetype;
    }
    if (entry.energy && ENERGY_IDS.has(entry.energy)) {
      next.energy = entry.energy;
    }
    if (next.archetype || next.energy) {
      clean[String(id)] = next;
    }
  }
  return clean;
}

function sanitizeThemeOptions(raw) {
  const src = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  const opacity = Number(src.cardGlassOpacity);
  const designLanguage = DESIGN_LANGUAGE_LIST.includes(src.designLanguage)
    ? src.designLanguage
    : DEFAULT_THEME_OPTIONS.designLanguage;
  const preset = PRESET_LIST.includes(src.preset) ? src.preset : DEFAULT_THEME_OPTIONS.preset;
  const worldview = WORLDVIEW_LIST.includes(src.worldview)
    ? src.worldview
    : LEGACY_PRESET_TO_WORLDVIEW[preset] || DEFAULT_THEME_OPTIONS.worldview;
  const fxIntensity = FX_INTENSITY_LIST.includes(src.fxIntensity)
    ? src.fxIntensity
    : DEFAULT_THEME_OPTIONS.fxIntensity;

  return {
    designLanguage,
    worldview,
    fxIntensity,
    preset,
    defaultView: VIEW_LIST.includes(src.defaultView) ? src.defaultView : DEFAULT_THEME_OPTIONS.defaultView,
    showRegionMap: typeof src.showRegionMap === 'boolean' ? src.showRegionMap : DEFAULT_THEME_OPTIONS.showRegionMap,
    cardGlassOpacity: Number.isFinite(opacity)
      ? Math.min(0.98, Math.max(0.45, Math.round(opacity * 100) / 100))
      : DEFAULT_THEME_OPTIONS.cardGlassOpacity,
    accentColor: ACCENT_LIST.includes(src.accentColor) ? src.accentColor : DEFAULT_THEME_OPTIONS.accentColor,
    showSecondaryMetrics:
      typeof src.showSecondaryMetrics === 'boolean'
        ? src.showSecondaryMetrics
        : DEFAULT_THEME_OPTIONS.showSecondaryMetrics,
    threeNetHistoryCycles: THREE_NET_CYCLES_LIST.includes(Number(src.threeNetHistoryCycles))
      ? Number(src.threeNetHistoryCycles)
      : DEFAULT_THEME_OPTIONS.threeNetHistoryCycles,
    nodeProfiles: sanitizeNodeProfiles(src.nodeProfiles),
  };
}

function resolveInitialLanguage(defaultLanguage) {
  const dl = String(defaultLanguage || 'auto').toLowerCase();
  if (dl === 'zh' || dl.startsWith('zh-')) return 'zh';
  if (dl === 'en' || dl.startsWith('en-')) return 'en';
  if (typeof navigator !== 'undefined') {
    const nav = String(navigator.language || 'zh').toLowerCase();
    return nav.startsWith('zh') ? 'zh' : 'en';
  }
  return 'zh';
}

function resolveEffectiveTheme(mode, designLanguage) {
  if (mode === 'dark' || mode === 'light') return mode;
  if (designLanguage === 'claude-editorial') return 'light';
  if (typeof window !== 'undefined' && window.matchMedia) {
    if (window.matchMedia('(prefers-color-scheme: dark)').matches) return 'dark';
  }
  return 'light';
}

export const configState = reactive({
  loaded: false,
  loading: false,
  error: '',
  raw: {},
  version: '',
  lastWorkersVersion: null,
  lastAgentVersion: null,
  isPublic: true,
  authorized: false,
  turnstileEnabled: false,
  turnstileSiteKey: '',
  needsTurnstile: false,
  siteTitle: '',
  preferredTheme: 'auto',
  themeMode: 'auto',
  resolvedTheme: 'light',
  lang: 'zh',
  frontendWsTimeoutMinutes: 0,
  themeOptions: { ...DEFAULT_THEME_OPTIONS, nodeProfiles: {} },
  activeView: 'card',
  toastMessage: '',
  savingOptions: false,
  drawerOpen: false,
  backgroundImage: getStaticBackgroundMeta(),
});

let configPromise = null;
let toastTimer = null;
let mediaListenerBound = false;

export function showToast(msg) {
  configState.toastMessage = msg;
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    configState.toastMessage = '';
    toastTimer = null;
  }, 2800);
}

export function applyDomAppearance() {
  if (typeof document === 'undefined') return;
  const html = document.documentElement;
  const dl = configState.themeOptions.designLanguage || 'claude-editorial';
  const wv = configState.themeOptions.worldview || 'orbital-deck';
  const fx = configState.themeOptions.fxIntensity || 'balanced';
  configState.resolvedTheme = resolveEffectiveTheme(configState.themeMode, dl);

  html.setAttribute('data-lang-style', dl);
  html.setAttribute('data-worldview', wv);
  html.setAttribute('data-fx', fx);
  html.setAttribute('data-preset', configState.themeOptions.preset);
  html.setAttribute('data-theme', configState.resolvedTheme);
  html.setAttribute('data-accent', configState.themeOptions.accentColor);
  html.setAttribute('lang', configState.lang === 'zh' ? 'zh-CN' : 'en');
  html.style.setProperty('--glass-alpha', String(configState.themeOptions.cardGlassOpacity));

  if (configState.siteTitle) {
    document.title = configState.siteTitle;
  }

  if (configState.backgroundImage) {
    document.body.style.setProperty('--custom-bg-image', `url("${configState.backgroundImage}")`);
    document.body.classList.add('has-custom-bg');
  } else {
    document.body.style.removeProperty('--custom-bg-image');
    document.body.classList.remove('has-custom-bg');
  }
}

function bindSystemThemeListener() {
  if (mediaListenerBound || typeof window === 'undefined' || !window.matchMedia) return;
  mediaListenerBound = true;
  const mq = window.matchMedia('(prefers-color-scheme: dark)');
  const onChange = () => {
    if (configState.themeMode === 'auto') {
      applyDomAppearance();
    }
  };
  if (mq.addEventListener) mq.addEventListener('change', onChange);
}

function applyConfigPayload(cfg, { hadTurnstileHeader = false } = {}) {
  configState.raw = cfg || {};
  configState.version = String(cfg?.version || '');
  configState.lastWorkersVersion = cfg?.last_workers_version || null;
  configState.lastAgentVersion = cfg?.last_agent_version || null;
  configState.isPublic = cfg?.is_public === true || cfg?.is_public === 'true';
  configState.authorized = cfg?.authorization === true;
  configState.turnstileEnabled = cfg?.turnstile_enabled === true || cfg?.turnstile_enabled === 'true';
  configState.turnstileSiteKey = String(cfg?.turnstile_site_key || '');
  configState.siteTitle = String(cfg?.site_title || '');
  configState.preferredTheme = ['auto', 'light', 'dark'].includes(cfg?.preferred_theme)
    ? cfg.preferred_theme
    : 'auto';
  configState.themeMode = configState.preferredTheme;
  configState.lang = resolveInitialLanguage(cfg?.default_language);
  configState.frontendWsTimeoutMinutes = Number(cfg?.frontend_ws_timeout_minutes || 0);

  if (cfg?.background_image && !configState.backgroundImage) {
    configState.backgroundImage = String(cfg.background_image);
  }

  const sanitized = sanitizeThemeOptions(cfg?.theme_options);
  configState.themeOptions = sanitized;
  configState.activeView = sanitized.defaultView;

  if (cfg?.turnstile_verified) {
    setTurnstileVerified(cfg.turnstile_verified);
  } else if (hadTurnstileHeader && cfg?.verified === false) {
    clearTurnstileVerified();
  }

  configureHttpAuth({
    turnstileEnabled: configState.turnstileEnabled,
    onTurnstileRequired: () => {
      configState.needsTurnstile = true;
    },
  });

  if (configState.turnstileEnabled) {
    const serverVerified = Boolean(cfg?.verified || cfg?.turnstile_verified);
    configState.needsTurnstile = !serverVerified;
  } else {
    configState.needsTurnstile = false;
  }

  bindSystemThemeListener();
  applyDomAppearance();
}

export async function loadConfigOnce() {
  if (configState.loaded) return configState.raw;
  if (configPromise) return configPromise;

  configState.loading = true;
  configState.error = '';

  const base = getPrimaryApiBase();
  const cachedVerified = getTurnstileVerified();
  if (cachedVerified) {
    configureHttpAuth({ turnstileEnabled: true });
  }

  configPromise = (async () => {
    let cfg;
    let usedHeader = Boolean(cachedVerified);
    try {
      cfg = await apiGetConfig(base, { skipTurnstileHeader: !cachedVerified, allow403: true });
    } catch (err) {
      if (err?.status === 403 && cachedVerified) {
        clearTurnstileVerified();
        usedHeader = false;
        cfg = await apiGetConfig(base, { skipTurnstileHeader: true, allow403: true });
      } else {
        throw err;
      }
    }

    applyConfigPayload(cfg, { hadTurnstileHeader: usedHeader });
    configState.loaded = true;
    configState.loading = false;

    if (!configState.isPublic && !configState.authorized) {
      if (getJwtToken()) clearJwtToken();
      redirectToAdminOnce();
    }
    return cfg;
  })().catch((err) => {
    configState.loading = false;
    configState.error = err?.message || 'Failed to load /api/config';
    configPromise = null;
    throw err;
  });

  return configPromise;
}

export async function verifyTurnstileToken(token) {
  const base = getPrimaryApiBase();
  const cfg = await apiGetConfig(base, { turnstileToken: token, skipTurnstileHeader: false, allow403: true });
  if (cfg?.turnstile_verified) {
    setTurnstileVerified(cfg.turnstile_verified);
  }
  applyConfigPayload(cfg, { hadTurnstileHeader: true });
  if (cfg?.verified || cfg?.turnstile_verified) {
    configState.needsTurnstile = false;
    return true;
  }
  return false;
}

export function setDesignLanguage(lang) {
  if (!DESIGN_LANGUAGE_LIST.includes(lang)) return;
  configState.themeOptions.designLanguage = lang;
  applyDomAppearance();
}

export function setThemeMode(mode) {
  if (!['auto', 'light', 'dark'].includes(mode)) return;
  configState.themeMode = mode;
  applyDomAppearance();
}

export function setLang(lang) {
  if (lang !== 'zh' && lang !== 'en') return;
  configState.lang = lang;
  applyDomAppearance();
}

export function setWorldview(worldview) {
  if (!WORLDVIEW_LIST.includes(worldview)) return;
  configState.themeOptions.worldview = worldview;
  configState.themeOptions.preset = WORLDVIEW_TO_LEGACY_PRESET[worldview] || 'frosted-glass';
  applyDomAppearance();
}

export function setFxIntensity(fx) {
  if (!FX_INTENSITY_LIST.includes(fx)) return;
  configState.themeOptions.fxIntensity = fx;
  applyDomAppearance();
}

export function setPreset(preset) {
  if (!PRESET_LIST.includes(preset)) return;
  configState.themeOptions.preset = preset;
  const mappedWv = LEGACY_PRESET_TO_WORLDVIEW[preset];
  if (mappedWv) configState.themeOptions.worldview = mappedWv;
  applyDomAppearance();
}

export function setNodeProfile(serverId, profile) {
  const id = String(serverId || '').trim();
  if (!id) return;
  const next = { ...(configState.themeOptions.nodeProfiles || {}) };
  const current = next[id] ? { ...next[id] } : {};
  if (profile.archetype === '' || profile.archetype === null) {
    delete current.archetype;
  } else if (profile.archetype && ARCHETYPE_LIST.includes(profile.archetype)) {
    current.archetype = profile.archetype;
  }
  if (profile.energy === '' || profile.energy === null) {
    delete current.energy;
  } else if (profile.energy && ENERGY_IDS.has(profile.energy)) {
    current.energy = profile.energy;
  }
  if (current.archetype || current.energy) {
    next[id] = current;
  } else {
    delete next[id];
  }
  configState.themeOptions.nodeProfiles = next;
}

export function resetNodeProfile(serverId) {
  const id = String(serverId || '').trim();
  if (!id || !configState.themeOptions.nodeProfiles) return;
  const next = { ...configState.themeOptions.nodeProfiles };
  delete next[id];
  configState.themeOptions.nodeProfiles = next;
}

export function cycleThemeMode() {
  const order = ['light', 'dark', 'auto'];
  const idx = order.indexOf(configState.themeMode);
  configState.themeMode = order[(idx + 1) % order.length];
  applyDomAppearance();
}

export function toggleLanguage() {
  configState.lang = configState.lang === 'zh' ? 'en' : 'zh';
  applyDomAppearance();
}

export function setActiveView(view) {
  if (!VIEW_LIST.includes(view)) return;
  configState.activeView = view;
  configState.themeOptions.defaultView = view;
}

export function setAccentColor(accent) {
  if (!ACCENT_LIST.includes(accent)) return;
  configState.themeOptions.accentColor = accent;
  applyDomAppearance();
}

export function setGlassOpacity(val) {
  const n = Number(val);
  if (!Number.isFinite(n)) return;
  configState.themeOptions.cardGlassOpacity = Math.min(0.98, Math.max(0.45, Math.round(n * 100) / 100));
  applyDomAppearance();
}

export function toggleRegionMap() {
  configState.themeOptions.showRegionMap = !configState.themeOptions.showRegionMap;
}

export function setShowSecondaryMetrics(val) {
  configState.themeOptions.showSecondaryMetrics = Boolean(val);
}

export function toggleSecondaryMetrics() {
  configState.themeOptions.showSecondaryMetrics = !configState.themeOptions.showSecondaryMetrics;
}

export function setThreeNetHistoryCycles(cycles) {
  const n = Number(cycles);
  if (!THREE_NET_CYCLES_LIST.includes(n)) return;
  configState.themeOptions.threeNetHistoryCycles = n;
}

export async function persistThemeOptionsToCloud() {
  configState.savingOptions = true;
  try {
    const payload = sanitizeThemeOptions({
      ...configState.themeOptions,
      defaultView: configState.activeView,
    });
    const res = await apiSaveThemeOptions(getPrimaryApiBase(), payload);
    if (res?.theme_options && typeof res.theme_options === 'object' && !Array.isArray(res.theme_options)) {
      configState.themeOptions = sanitizeThemeOptions(res.theme_options);
    }
    applyDomAppearance();
    return { ok: true };
  } catch (err) {
    return { ok: false, status: err?.status || 0, message: err?.message || 'Save failed' };
  } finally {
    configState.savingOptions = false;
  }
}
