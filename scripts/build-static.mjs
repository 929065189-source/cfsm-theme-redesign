import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { join } from 'node:path';

function parseDotEnv(filePath) {
  if (!existsSync(filePath)) return {};
  const out = {};
  const lines = readFileSync(filePath, 'utf8').split(/\r?\n/);
  for (const raw of lines) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq === -1) continue;
    const key = line.slice(0, eq).trim();
    let val = line.slice(eq + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    out[key] = val;
  }
  return out;
}

function escapeAttr(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function toOriginList(raw) {
  return String(raw || '')
    .split(/[\s,]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

const dotEnv = parseDotEnv(join(process.cwd(), '.env'));
const getVar = (k) => (process.env[k] !== undefined ? process.env[k] : dotEnv[k] || '').trim();

const API_BASE = getVar('API_BASE');
const TITLE = getVar('TITLE');
const BACKGROUND_IMAGE = getVar('BACKGROUND_IMAGE');
const CSP_API = getVar('CSP_API');
const CSP_STATIC = getVar('CSP_STATIC');

console.log('[build-static] Running Vite production build...');
execSync('npx vite build', { stdio: 'inherit' });

const indexPath = join(process.cwd(), 'dist', 'index.html');
let html = readFileSync(indexPath, 'utf8');

const metaTags = [];
if (API_BASE) {
  metaTags.push(`<meta name="apiBase" content="${escapeAttr(API_BASE)}" />`);
}
if (BACKGROUND_IMAGE) {
  metaTags.push(`<meta name="backgroundImage" content="${escapeAttr(BACKGROUND_IMAGE)}" />`);
}

const apiOrigins = toOriginList(API_BASE).map((u) => {
  try {
    return new URL(u).origin;
  } catch {
    return u.replace(/\/+$/, '');
  }
});
const wsOrigins = apiOrigins.map((o) => o.replace(/^https:/, 'wss:').replace(/^http:/, 'ws:'));
const extraApi = toOriginList(CSP_API);
const extraStatic = toOriginList(CSP_STATIC);

if (API_BASE || CSP_API || CSP_STATIC) {
  const connectSrc = Array.from(
    new Set(["'self'", 'https://challenges.cloudflare.com', ...apiOrigins, ...wsOrigins, ...extraApi])
  ).join(' ');
  const imgSrc = Array.from(
    new Set(["'self'", 'data:', 'blob:', 'https:', ...apiOrigins, ...extraStatic])
  ).join(' ');
  const styleSrc = Array.from(new Set(["'self'", "'unsafe-inline'", ...extraStatic])).join(' ');
  const fontSrc = Array.from(new Set(["'self'", 'data:', ...extraStatic])).join(' ');
  const scriptSrc = Array.from(
    new Set(["'self'", "'unsafe-inline'", 'https://challenges.cloudflare.com', ...extraStatic])
  ).join(' ');
  const frameSrc = "'self' https://challenges.cloudflare.com";
  const csp = [
    `default-src 'self'`,
    `connect-src ${connectSrc}`,
    `img-src ${imgSrc}`,
    `style-src ${styleSrc}`,
    `font-src ${fontSrc}`,
    `script-src ${scriptSrc}`,
    `frame-src ${frameSrc}`
  ].join('; ');
  metaTags.push(`<meta http-equiv="Content-Security-Policy" content="${escapeAttr(csp)}" />`);
}

html = html.replace('<!--CFSM_STATIC_META-->', metaTags.join('\n    '));
if (TITLE) {
  html = html.replace(/<title>[\s\S]*?<\/title>/, `<title>${escapeHtml(TITLE)}</title>`);
}

writeFileSync(indexPath, html, 'utf8');
execSync('node scripts/verify-dist.mjs', { stdio: 'inherit' });
console.log('[build-static] Static build complete.');
