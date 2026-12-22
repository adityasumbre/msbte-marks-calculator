// Post-build step: generate out/sw.js with a precache manifest for the static export.
// Run automatically by `npm run build` after `next build`.
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { renderServiceWorker } = require('./sw-template.js');

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = path.join(projectRoot, 'out');

if (!existsSync(outDir) || !statSync(outDir).isDirectory()) {
  console.error('[build-sw] out/ directory not found. Run `next build` first.');
  process.exit(1);
}

function walk(dir, base = '') {
  const results = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const rel = base ? `${base}/${entry.name}` : entry.name;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) results.push(...walk(full, rel));
    else if (entry.isFile()) results.push({ rel, full, size: statSync(full).size });
  }
  return results;
}

const allFiles = walk(outDir);
const byRel = new Map(allFiles.map((f) => [f.rel, f]));

/** Precache entries as URL paths relative to the site root. */
const precache = new Set(['/', '/offline.html', '/manifest.webmanifest']);

function addIfPresent(rel) {
  if (byRel.has(rel)) {
    precache.add('/' + rel.split(path.sep).join('/'));
    return true;
  }
  return false;
}

// Home and informational pages plus their RSC payloads, so key pages work offline.
function addRoute(route) {
  if (!addIfPresent(`${route}/index.html`)) return;
  // Next.js static export names the RSC payload either after the route directory or as <route>.txt.
  for (const candidate of [`${route}/index.txt`, `${route}.txt`, `${route}/index.rsc`]) addIfPresent(candidate);
}

if (addIfPresent('index.html')) {
  if (!addIfPresent('index.txt')) {
    for (const candidate of ['index.rsc', '_.txt']) addIfPresent(candidate);
  }
}
for (const route of ['about', 'guides', 'faq', 'contact', 'privacy-policy', 'terms', 'disclaimer']) {
  addRoute(route);
}
for (const file of allFiles) {
  const rel = file.rel.split(path.sep).join('/');
  const match = /^guides\/[^/]+$/.exec(rel.replace(/\/index\.html$/, ''));
  if (match && rel.endsWith('/index.html')) addRoute(match[0]);
}

// Everything under /_next/static (hashed JS, CSS, fonts, media, RSC segments).
for (const file of allFiles) {
  if (file.rel.startsWith('_next/static/')) {
    precache.add('/' + file.rel.split(path.sep).join('/'));
  }
}

// Verified curriculum datasets, icons and any other static assets.
for (const file of allFiles) {
  const rel = file.rel.split(path.sep).join('/');
  if (
    rel.startsWith('data/') ||
    rel.startsWith('icons/') ||
    rel.startsWith('images/') ||
    rel.startsWith('fonts/')
  ) {
    precache.add('/' + rel);
  }
}

// Root-level metadata images/fonts (e.g. /icon.png, /favicon.ico) but never HTML, RSC text, sw.js or SEO files.
for (const file of allFiles) {
  const rel = file.rel;
  if (rel.includes('/')) continue;
  if (/\.(?:png|jpe?g|webp|svg|ico|woff2?|ttf|otf)$/i.test(rel)) {
    precache.add('/' + rel);
  }
}

// Keep a deterministic order so the version hash is stable for identical builds.
const precacheUrls = [...precache].sort();

// Content-based version: hash of URL list plus sizes and modification times of precached files.
const hash = createHash('sha256');
for (const url of precacheUrls) {
  hash.update(url);
  if (url === '/') continue;
  const rel = url.slice(1);
  const candidates = [rel, `${rel}index.html`];
  const found = candidates.map((c) => byRel.get(c)).find(Boolean);
  if (found) {
    hash.update(String(found.size));
    hash.update(String(statSync(found.full).mtimeMs));
  }
}
const version = hash.digest('hex').slice(0, 12);

const swSource = renderServiceWorker({
  version,
  precacheUrls,
  offlineUrl: '/offline.html',
});

writeFileSync(path.join(outDir, 'sw.js'), swSource, 'utf8');

const totalBytes = precacheUrls.reduce((sum, url) => {
  if (url === '/') return sum + (byRel.get('index.html')?.size ?? 0);
  const rel = url.slice(1);
  const file = byRel.get(rel) ?? byRel.get(`${rel}index.html`);
  return sum + (file?.size ?? 0);
}, 0);

console.log(
  `[build-sw] wrote out/sw.js (cache ${version}): ${precacheUrls.length} precache entries, ${(totalBytes / 1024 / 1024).toFixed(2)} MiB.`,
);
