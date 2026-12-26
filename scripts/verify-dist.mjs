import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const distDir = join(process.cwd(), 'dist');
const entries = readdirSync(distDir).sort();

if (entries.length !== 2 || entries[0] !== 'assets' || entries[1] !== 'index.html') {
  console.error('[verify-dist] FAIL: dist/ must contain ONLY index.html and assets/, got:', entries);
  process.exit(1);
}

if (!statSync(join(distDir, 'assets')).isDirectory()) {
  console.error('[verify-dist] FAIL: dist/assets must be a directory');
  process.exit(1);
}

const html = readFileSync(join(distDir, 'index.html'), 'utf8');
if (/(src|href)="\/assets\//.test(html)) {
  console.error('[verify-dist] FAIL: dist/index.html contains root-absolute /assets/ references instead of relative paths');
  process.exit(1);
}

const assetFiles = readdirSync(join(distDir, 'assets')).sort();
let totalBytes = statSync(join(distDir, 'index.html')).size;
for (const f of assetFiles) {
  totalBytes += statSync(join(distDir, 'assets', f)).size;
}
console.log(`[verify-dist] PASS: dist/ entries=${JSON.stringify(entries)}, assets=${assetFiles.length}, total=${(totalBytes / 1024).toFixed(1)} KB`);
