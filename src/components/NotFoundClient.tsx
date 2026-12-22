'use client';

import Link from 'next/link';
import { ArrowLeft, Calculator, SearchX } from 'lucide-react';
import { useLanguage } from '@/components/Providers';

export function NotFoundClient() {
  const { t } = useLanguage();

  return (
    <div className="mx-auto flex max-w-xl flex-col items-center px-4 py-20 text-center sm:px-6">
      <span className="grid h-16 w-16 place-items-center rounded-2xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-300">
        <SearchX className="h-8 w-8" aria-hidden="true" />
      </span>
      <p className="mt-5 text-sm font-extrabold tracking-widest text-indigo-600 dark:text-indigo-400">404</p>
      <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
        {t('notFound.title')}
      </h1>
      <p className="mt-2 max-w-md text-sm leading-relaxed text-slate-600 dark:text-slate-300">
        {t('notFound.body')}
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-2.5">
        <Link href="/" className="btn-primary">
          <Calculator className="h-4 w-4" aria-hidden="true" />
          {t('notFound.cta')}
        </Link>
        <Link href="/#programmes" className="btn-secondary">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          {t('nav.programmes')}
        </Link>
      </div>
    </div>
  );
}
