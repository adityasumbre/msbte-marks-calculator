'use client';

import Link from 'next/link';
import {
  ArrowLeft,
  BadgeCheck,
  BookOpen,
  Database,
  ExternalLink,
  FileCheck2,
  Layers,
  ListChecks,
  Lock,
  Scale,
  ShieldCheck,
  Target,
} from 'lucide-react';
import { useLanguage } from '@/components/Providers';
import { ACTIVE_SCHEME_IDS, inventory } from '@/lib/data-loader';
import { formatIsoDate, formatNumber } from '@/lib/format';

/**
 * Individual assertions executed by `npm run validate-data` across all datasets.
 * Kept in sync with research/DATA-VALIDATION-REPORT.md when datasets change.
 */
const VALIDATION_ASSERTIONS = 4064;

export function AboutClient() {
  const { t, language } = useLanguage();
  const stats = inventory.meta.stats;
  const snapshot = formatIsoDate(stats.retrievedAt, language);

  // Coverage shown on the site is limited to the schemes offered publicly (K and F).
  const activeSchemes = inventory.schemes.filter((scheme) => ACTIVE_SCHEME_IDS.includes(scheme.id));
  const activeCounts = activeSchemes.map((scheme) => inventory.meta.schemeCounts[scheme.id]);
  const activeListings = activeCounts.reduce((sum, counts) => sum + counts.programmes, 0);
  const activeVerified = activeCounts.reduce((sum, counts) => sum + counts.verifiedProgrammes, 0);
  const activeAnnual = activeCounts.reduce((sum, counts) => sum + counts.annualOnly, 0);

  const coverage: Array<{ label: string; value: string }> = [
    { label: t('about.coverage.schemes'), value: formatNumber(activeSchemes.length) },
    { label: t('about.coverage.listings'), value: formatNumber(activeListings) },
    { label: t('about.coverage.verified'), value: formatNumber(activeVerified) },
    { label: t('about.coverage.pending'), value: formatNumber(activeAnnual) },
    { label: t('about.coverage.datasets'), value: formatNumber(stats.verifiedDatasets) },
    {
      label: t('about.coverage.subjects'),
      value: formatNumber(stats.verifiedSubjectsIncludingElectiveOptions),
    },
    {
      label: t('about.coverage.electives', { groups: formatNumber(stats.verifiedElectiveGroups) }),
      value: formatNumber(stats.verifiedElectiveOptions),
    },
  ];

  const sections: Array<{ icon: typeof ShieldCheck; title: string; body: string }> = [
    { icon: Database, title: t('about.section.sources.title'), body: t('about.section.sources.body') },
    { icon: BadgeCheck, title: t('about.section.verified.title'), body: t('about.section.verified.body') },
    { icon: ListChecks, title: t('about.section.electives.title'), body: t('about.section.electives.body') },
    { icon: Scale, title: t('about.section.bands.title'), body: t('about.section.bands.body') },
    {
      icon: FileCheck2,
      title: t('about.section.validation.title'),
      body: t('about.section.validation.body', {
        datasets: formatNumber(stats.verifiedDatasets),
        assertions: formatNumber(VALIDATION_ASSERTIONS),
      }),
    },
    { icon: Lock, title: t('about.section.privacy.title'), body: t('about.section.privacy.body') },
    { icon: ShieldCheck, title: t('about.section.limits.title'), body: t('about.section.limits.body') },
  ];

  return (
    <div className="mx-auto max-w-4xl px-4 pb-16 pt-6 sm:px-6">
      <div className="mb-5">
        <Link
          href="/"
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-1 text-sm font-semibold text-slate-600 transition-colors hover:text-indigo-700 dark:text-slate-300 dark:hover:text-indigo-300"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          {t('about.backHome')}
        </Link>
      </div>

      <header className="mb-6">
        <p className="section-eyebrow">{t('about.eyebrow')}</p>
        <h1 className="mt-1.5 text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
          {t('about.title')}
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          {t('about.intro')}
        </p>
      </header>

      {/* Coverage */}
      <section aria-labelledby="coverage-title" className="card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-4 dark:border-slate-800 sm:px-5">
          <div className="flex items-center gap-2">
            <Layers className="h-4 w-4 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
            <h2 id="coverage-title" className="text-base font-bold text-slate-900 dark:text-white">
              {t('about.section.coverage.title')}
            </h2>
          </div>
          <span className="text-[11px] font-semibold text-slate-400 dark:text-slate-500">
            {t('about.snapshot', { date: snapshot })}
          </span>
        </div>

        <dl className="grid grid-cols-2 gap-2.5 px-4 py-4 sm:grid-cols-4 sm:px-5">
          {coverage.map((item) => (
            <div
              key={item.label}
              className="rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-3 dark:border-slate-800 dark:bg-slate-950/40"
            >
              <dd className="text-2xl font-extrabold tabular-nums tracking-tight text-slate-900 dark:text-white">
                {item.value}
              </dd>
              <dt className="mt-0.5 text-[11px] font-semibold leading-snug text-slate-500 dark:text-slate-400">
                {item.label}
              </dt>
            </div>
          ))}
        </dl>

        <p className="border-t border-slate-100 px-4 py-3.5 text-xs leading-relaxed text-slate-600 dark:border-slate-800 dark:text-slate-300 sm:px-5">
          {t('about.coverage.breakdown', {
            listings: formatNumber(activeListings),
            verified: formatNumber(activeVerified),
            annual: formatNumber(activeAnnual),
            datasets: formatNumber(stats.verifiedDatasets),
          })}
        </p>
      </section>

      {/* Annual-pattern curricula */}
      <section className="mt-4 rounded-2xl border border-amber-200 bg-amber-50/70 p-4 dark:border-amber-900/60 dark:bg-amber-950/25 sm:p-5">
        <div className="flex items-start gap-3">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300">
            <Target className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">{t('about.section.pending.title')}</h2>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
              {t('about.section.pending.body')}
            </p>
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {activeSchemes.map((scheme) => {
                const counts = inventory.meta.schemeCounts[scheme.id];
                return (
                  <span
                    key={scheme.id}
                    className="badge bg-white text-slate-700 ring-1 ring-slate-200 dark:bg-slate-900 dark:text-slate-200 dark:ring-slate-700"
                  >
                    {scheme.name}: {counts.verifiedProgrammes} {t('about.status.verified').toLowerCase()} ·{' '}
                    {counts.annualOnly} {t('about.status.annual').toLowerCase()}
                  </span>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Method sections */}
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {sections.map((section) => (
          <section key={section.title} className="card p-4 sm:p-5">
            <div className="flex items-start gap-3">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-300">
                <section.icon className="h-4 w-4" aria-hidden="true" />
              </span>
              <div>
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">{section.title}</h2>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">{section.body}</p>
              </div>
            </div>
          </section>
        ))}
      </div>

      {/* CTAs */}
      <div className="mt-6 flex flex-wrap items-center gap-2.5">
        <Link href="/#programmes" className="btn-primary">
          <BookOpen className="h-4 w-4" aria-hidden="true" />
          {t('about.cta.calculator')}
        </Link>
        <a
          href="https://econtent.msbte.edu.in/curriculum_search/"
          target="_blank"
          rel="noopener noreferrer"
          className="btn-secondary"
        >
          {t('about.cta.source')}
          <ExternalLink className="h-4 w-4" aria-hidden="true" />
        </a>
      </div>
    </div>
  );
}
