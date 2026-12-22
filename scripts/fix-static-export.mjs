// Post-build normalization for Next.js static export.
//
// Next's client router prefetches route-segment payloads from flat, dotted
// filenames, e.g. `/guides/__next.guides.__PAGE__.txt`. For nested routes the
// exporter can instead emit the same payload as a directory tree, e.g.
// `out/guides/__next.guides/__PAGE__.txt`, which 404s on any plain static host.
//
// This script flattens those `__next.*` directories back into the dotted
// filenames the client expects, so prefetching and client-side navigation work
// on every static host without rewrite rules. The root page is already flat,
// so only nested routes are touched.
import { existsSync, readdirSync, renameSync, rmSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = path.join(projectRoot, 'out');

if (!existsSync(outDir) || !statSync(outDir).isDirectory()) {
  console.error('[fix-static-export] out/ directory not found. Run `next build` first.');
  process.exit(1);
}

function collectFiles(dir, base = '') {
  const results = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const rel = base ? `${base}/${entry.name}` : entry.name;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) results.push(...collectFiles(full, rel));
    else if (entry.isFile()) results.push({ rel, full });
  }
  return results;
}

let flattened = 0;

function walk(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const full = path.join(dir, entry.name);
    if (entry.name.startsWith('__next.')) {
      for (const file of collectFiles(full)) {
        const flatName = `${entry.name}.${file.rel.split('/').join('.')}`;
        const dest = path.join(dir, flatName);
        if (!existsSync(dest)) {
          renameSync(file.full, dest);
          flattened += 1;
        }
      }
      rmSync(full, { recursive: true, force: true });
    } else {
      walk(full);
    }
  }
}

walk(outDir);
console.log(`[fix-static-export] flattened ${flattened} route-segment payload file(s).`);
