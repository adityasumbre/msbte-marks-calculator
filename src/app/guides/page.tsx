import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, BookOpen, Clock } from 'lucide-react';
import { Breadcrumbs } from '@/components/Breadcrumbs';
import { GUIDES } from '@/content/guides';

export const metadata: Metadata = {
  title: 'MSBTE Guides & Articles',
  description:
    'Original guides for MSBTE diploma students: how to calculate percentage, K-Scheme passing criteria, grading, internal and external marks, final diploma percentage and K vs I scheme.',
  alternates: { canonical: '/guides/' },
};

export default function GuidesPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 pb-16 pt-6 sm:px-6">
      <Breadcrumbs items={[{ label: 'Guides' }]} />
      <header className="mb-6 max-w-2xl">
        <p className="section-eyebrow">Educational resources</p>
        <h1 className="mt-1.5 text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
          MSBTE Guides &amp; Articles
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          Plain-English explanations of MSBTE marks, percentages, passing criteria and schemes — written for diploma
          students and grounded in verified official scheme data.
        </p>
      </header>

      <div className="grid gap-4 sm:grid-cols-2">
        {GUIDES.map((guide) => (
          <article key={guide.slug} className="card flex flex-col p-5">
            <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.12em] text-indigo-600 dark:text-indigo-400">
              <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
              Guide
            </div>
            <h2 className="mt-2 text-lg font-extrabold leading-snug tracking-tight text-slate-900 dark:text-white">
              <Link href={`/guides/${guide.slug}/`} className="hover:text-indigo-700 dark:hover:text-indigo-300">
                {guide.title}
              </Link>
            </h2>
            <p className="mt-1.5 flex-1 text-sm leading-relaxed text-slate-600 dark:text-slate-300">{guide.excerpt}</p>
            <div className="mt-4 flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-400 dark:text-slate-500">
                <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                {guide.readMinutes} min read
              </span>
              <Link
                href={`/guides/${guide.slug}/`}
                className="inline-flex items-center gap-1 text-sm font-bold text-indigo-700 hover:underline dark:text-indigo-300"
              >
                Read guide
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </article>
        ))}
      </div>

      <div className="mt-8 rounded-2xl border border-indigo-200/70 bg-indigo-50/60 p-5 dark:border-indigo-900/50 dark:bg-indigo-950/30">
        <h2 className="text-base font-bold text-slate-900 dark:text-white">Ready to calculate your percentage?</h2>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
          Select your scheme, programme and semester to use the verified marks calculator.
        </p>
        <Link href="/#programmes" className="btn-primary mt-3">
          Open the calculator
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>
    </div>
  );
}
