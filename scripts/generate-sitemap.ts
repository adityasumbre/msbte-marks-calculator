/**
 * Generates public/robots.txt and public/sitemap.xml from the verified inventory.
 * Runs before `next build` (npm run generate:seo) so both files are copied into out/.
 *
 * Site URL resolution: NEXT_PUBLIC_SITE_URL → VERCEL_URL (https) → Netlify URL → localhost.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { GUIDES } from '../src/content/guides';

interface InventoryDataset {
  schemeId: string;
  branchId: string;
  semester: number;
  branch: string;
  branchCode: string;
}

interface InventoryFile {
  meta: {
    stats: { retrievedAt: string };
    datasets: InventoryDataset[];
  };
}

const root = process.cwd();
const inventory = JSON.parse(
  readFileSync(path.join(root, 'src', 'data', 'inventory.json'), 'utf8'),
) as InventoryFile;

function resolveSiteUrl(): string {
  const explicit = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (explicit) return explicit.replace(/\/+$/, '');
  const vercel = process.env.VERCEL_URL?.trim();
  if (vercel) return `https://${vercel.replace(/^https?:\/\//, '').replace(/\/+$/, '')}`;
  const netlify = process.env.URL?.trim();
  if (netlify) {
    const withProtocol = /^https?:\/\//.test(netlify) ? netlify : `https://${netlify}`;
    return withProtocol.replace(/\/+$/, '');
  }
  return 'http://localhost:3000';
}

const siteUrl = resolveSiteUrl();
if (!process.env.NEXT_PUBLIC_SITE_URL) {
  console.warn(
    '[generate-sitemap] NEXT_PUBLIC_SITE_URL is not set; using fallback ' +
      `${siteUrl}. Set NEXT_PUBLIC_SITE_URL to your production origin for correct canonical URLs, sitemap and robots.txt.`,
  );
}

interface SitemapEntry {
  path: string;
  changefreq: 'daily' | 'weekly' | 'monthly' | 'yearly';
  priority: string;
}

const STATIC_PAGES: SitemapEntry[] = [
  { path: '/', changefreq: 'weekly', priority: '1.0' },
  { path: '/about/', changefreq: 'monthly', priority: '0.5' },
  { path: '/guides/', changefreq: 'weekly', priority: '0.8' },
  { path: '/faq/', changefreq: 'monthly', priority: '0.7' },
  { path: '/contact/', changefreq: 'monthly', priority: '0.5' },
  { path: '/privacy-policy/', changefreq: 'yearly', priority: '0.3' },
  { path: '/terms/', changefreq: 'yearly', priority: '0.3' },
  { path: '/disclaimer/', changefreq: 'yearly', priority: '0.3' },
];

const entries: SitemapEntry[] = [...STATIC_PAGES];

// Educational guides (one URL per guide, generated from the guide registry).
const guidePaths = GUIDES.map((guide) => `/guides/${guide.slug}/`).sort();
for (const guidePath of guidePaths) {
  entries.push({ path: guidePath, changefreq: 'monthly', priority: '0.7' });
}

// Aggregate + calculator routes from the verified dataset index (65 aggregate, 373 calculator).
const aggregateKeys = new Set<string>();
const calculatorPaths: string[] = [];
for (const dataset of inventory.meta.datasets) {
  const aggregateKey = `${dataset.schemeId}/${dataset.branchId}`;
  if (!aggregateKeys.has(aggregateKey)) {
    aggregateKeys.add(aggregateKey);
    entries.push({ path: `/aggregate/${aggregateKey}/`, changefreq: 'monthly', priority: '0.6' });
  }
  calculatorPaths.push(`/calculator/${aggregateKey}/semester-${dataset.semester}/`);
}
for (const calcPath of calculatorPaths.sort()) {
  entries.push({ path: calcPath, changefreq: 'monthly', priority: '0.8' });
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

const lastmod = inventory.meta.stats.retrievedAt;
const sitemap = [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
  ...entries.map((entry) =>
    [
      '  <url>',
      `    <loc>${escapeXml(`${siteUrl}${entry.path}`)}</loc>`,
      `    <lastmod>${escapeXml(lastmod)}</lastmod>`,
      `    <changefreq>${entry.changefreq}</changefreq>`,
      `    <priority>${entry.priority}</priority>`,
      '  </url>',
    ].join('\n'),
  ),
  '</urlset>',
  '',
].join('\n');

const robots = [
  'User-agent: *',
  'Allow: /',
  '',
  `Sitemap: ${siteUrl}/sitemap.xml`,
  '',
].join('\n');

writeFileSync(path.join(root, 'public', 'sitemap.xml'), sitemap, 'utf8');
writeFileSync(path.join(root, 'public', 'robots.txt'), robots, 'utf8');

console.log(
  `[generate-sitemap] wrote public/sitemap.xml (${entries.length} URLs: ${STATIC_PAGES.length} static, ${guidePaths.length} guides, ${aggregateKeys.size} aggregate, ${calculatorPaths.length} calculator) and public/robots.txt for ${siteUrl}`,
);
