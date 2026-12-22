'use client';

import Link from 'next/link';
import { Calculator, ExternalLink, ShieldCheck } from 'lucide-react';
import { inventory } from '@/lib/data-loader';
import { formatIsoDate } from '@/lib/format';
import { useLanguage } from './Providers';

export function SiteFooter() {
  const { language, t } = useLanguage();
  const snapshot = formatIsoDate(inventory.meta.stats.retrievedAt, language);

  const linkClass =
    'font-medium text-slate-600 transition-colors hover:text-indigo-600 dark:text-slate-300 dark:hover:text-indigo-400';

  return (
    <footer className="no-print mt-16 border-t border-slate-200/80 bg-white dark:border-slate-800 dark:bg-slate-950">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-2 lg:grid-cols-[1.5fr_0.9fr_0.9fr_1.1fr]">
        <div>
          <div className="flex items-center gap-2.5">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-indigo-500 to-indigo-700 text-white shadow-sm">
              <Calculator className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className="text-[15px] font-bold tracking-tight text-slate-900 dark:text-white">{t('brand')}</span>
          </div>
          <p className="mt-4 max-w-md text-sm leading-relaxed text-slate-500 dark:text-slate-400">
            {t('footer.disclaimer')}
          </p>
          <p className="mt-3 text-xs font-medium text-slate-400 dark:text-slate-500">{t('footer.notAffiliated')}</p>
        </div>

        <div>
          <h2 className="text-xs font-bold uppercase tracking-[0.14em] text-slate-400 dark:text-slate-500">
            {t('footer.explore')}
          </h2>
          <ul className="mt-4 space-y-2.5 text-sm">
            <li>
              <Link href="/" className={linkClass}>
                {t('nav.home')}
              </Link>
            </li>
            <li>
              <Link href="/#programmes" className={linkClass}>
                {t('nav.programmes')}
              </Link>
            </li>
            <li>
              <Link href="/guides/" className={linkClass}>
                {t('footer.guides')}
              </Link>
            </li>
            <li>
              <Link href="/about/" className={linkClass}>
                {t('footer.about')}
              </Link>
            </li>
            <li>
              <Link href="/faq/" className={linkClass}>
                {t('nav.faq')}
              </Link>
            </li>
            <li>
              <Link href="/contact/" className={linkClass}>
                {t('footer.contact')}
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <h2 className="text-xs font-bold uppercase tracking-[0.14em] text-slate-400 dark:text-slate-500">
            {t('footer.legal')}
          </h2>
          <ul className="mt-4 space-y-2.5 text-sm">
            <li>
              <Link href="/privacy-policy/" className={linkClass}>
                {t('nav.privacy')}
              </Link>
            </li>
            <li>
              <Link href="/terms/" className={linkClass}>
                {t('nav.terms')}
              </Link>
            </li>
            <li>
              <Link href="/disclaimer/" className={linkClass}>
                {t('nav.disclaimer')}
              </Link>
            </li>
            <li>
              <a
                href="https://econtent.msbte.edu.in/curriculum_search/"
                target="_blank"
                rel="noopener noreferrer"
                className={`inline-flex items-center gap-1.5 ${linkClass}`}
              >
                {t('common.officialSource')}
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            </li>
          </ul>
        </div>

        <div>
          <h2 className="text-xs font-bold uppercase tracking-[0.14em] text-slate-400 dark:text-slate-500">
            {t('footer.dataTitle')}
          </h2>
          <ul className="mt-4 space-y-3 text-sm leading-relaxed text-slate-500 dark:text-slate-400">
            <li className="flex gap-2">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" aria-hidden="true" />
              <span>{t('footer.privacy')}</span>
            </li>
            <li>{t('footer.dataNote', { date: snapshot })}</li>
          </ul>
        </div>
      </div>
      <div className="border-t border-slate-100 py-5 dark:border-slate-900">
        <div className="mx-auto flex max-w-6xl flex-col gap-1 px-4 text-xs text-slate-400 dark:text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <span>
            © {new Date().getFullYear()} {t('brand')}
          </span>
          <span>{t('footer.madeFor')}</span>
        </div>
      </div>
    </footer>
  );
}
