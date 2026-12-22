# MSBTE Marks Calculator

Independent, offline-ready MSBTE diploma marks calculator built with Next.js static export.
It covers verified **K-Scheme** and **F-Scheme** semester datasets, shows subject pass/fail
against official pass rules, estimates percentage and indicative bands, and helps plan a
target percentage.

> This is not an official MSBTE website. It is not affiliated with, authorised by or endorsed
> by the Maharashtra State Board of Technical Education.

## Features

- **Calculator** for every verified programme and semester (373 datasets, 2,564 subject rows).
- **Verified data layer**: datasets are validated at build time and again in the browser before use.
- **Pass rules** from the official scheme tables (theory aggregate + separate practical/SLA minima).
- **All-semester aggregate** weighted by official maximum marks.
- **Target mode**: "what do I need in my remaining components?"
- **Exports**: PDF and image result cards.
- **Bilingual** English / Marathi interface, light / dark / system theme.
- **PWA**: installable, works offline, stores marks only in `localStorage` on your device.
- **Guides & articles** on percentages, passing criteria, grading, internal/external marks, and schemes.
- **Essential pages**: About, Contact, Privacy Policy, Terms, Disclaimer, FAQ.
- **SEO**: per-page titles/descriptions/canonicals, sitemap, robots.txt, breadcrumbs and JSON-LD
  (WebSite, Organization, WebApplication, Article, FAQPage, BreadcrumbList).
- **Ad-ready slots** and optional analytics that stay disabled until configured.

## Commands

```bash
npm install
npm run dev            # local development
npm run typecheck      # TypeScript check
npm test               # Vitest (calculator, validation, contact, data layer)
npm run build          # validate-data → generate sitemap/robots → next build → service worker
npm run preview        # serve the static out/ folder
```

The production output is the static `out/` directory. Deploy it to any static host
(Netlify, Cloudflare Pages, GitHub Pages, Vercel static, etc.). No Node server is required.

## Configuration

Copy `.env.example` to `.env.local` and fill in the values you need. All `NEXT_PUBLIC_*`
variables are inlined at build time, so **set them on your host and rebuild** with `npm run build`.

| Variable | Purpose |
| --- | --- |
| `NEXT_PUBLIC_SITE_URL` | Production origin (`https://example.com`) used for canonicals, sitemap, robots.txt and structured data. |
| `NEXT_PUBLIC_CONTACT_EMAIL` | Real inbox shown on Contact and legal pages. Default is the placeholder `your-email@gmail.com`. |
| `NEXT_PUBLIC_CONTACT_ENDPOINT` | Optional JSON form endpoint. When empty, the form opens the visitor's mail client (`mailto:`). |
| `NEXT_PUBLIC_ADSENSE_CLIENT` | Google AdSense publisher id (`ca-pub-...`). Ads are off unless set. |
| `NEXT_PUBLIC_ADSENSE_SLOT` | Default responsive ad unit id. Slots stay hidden until set. |
| `NEXT_PUBLIC_ANALYTICS_PROVIDER` | `plausible` or `umami` (cookieless). Empty = no analytics. |
| `NEXT_PUBLIC_ANALYTICS_DOMAIN` | Domain for Plausible or website id for Umami. |

## Before requesting AdSense review

1. Set `NEXT_PUBLIC_SITE_URL` to your live HTTPS domain and rebuild.
2. Set `NEXT_PUBLIC_CONTACT_EMAIL` to a real, monitored inbox (replace the placeholder).
3. Optionally set `NEXT_PUBLIC_CONTACT_ENDPOINT` so the contact form delivers mail directly.
4. Deploy `out/`, confirm `/sitemap.xml`, `/robots.txt` and every footer page return 200.
5. Add your site to Search Console and submit the sitemap.
6. After approval, add `NEXT_PUBLIC_ADSENSE_CLIENT` + `NEXT_PUBLIC_ADSENSE_SLOT`, rebuild, and
   place `ads.txt` at the site root (`google.com, pub-XXXXXXXXXXXXXXXX, DIRECT, f08c47fec0942fa0`).
7. Re-check the Privacy Policy if you change analytics or advertising settings.

Approval is decided solely by Google; this checklist improves readiness but cannot guarantee it.

## Project layout

- `src/app/` — routes (home, calculator, aggregate, about, guides, faq, contact, legal pages).
- `src/components/` — UI, calculator components, ads slot, analytics, breadcrumbs.
- `src/content/guides.ts` — original educational guides (verified facts only).
- `src/lib/` — calculator engine, validation, storage, config (`site.ts`), contact helpers, data loader.
- `src/data/inventory.json` + `public/data/` — verified official datasets.
- `scripts/` — data validation, sitemap/robots generation, service worker build.
- `tests/` — Vitest suites.
