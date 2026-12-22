import type { ReactNode } from 'react';
import { Breadcrumbs, type Crumb } from './Breadcrumbs';

interface PageShellProps {
  eyebrow: string;
  title: string;
  description?: string;
  breadcrumbs: Crumb[];
  children: ReactNode;
  /** Max width: `prose` for reading pages, `wide` for guide indexes. */
  width?: 'prose' | 'wide';
  updated?: string;
}

/**
 * Consistent layout for every informational page (legal, FAQ, contact, guides).
 * Keeps heading hierarchy correct: one H1 per page, H2/H3 inside the content.
 */
export function PageShell({ eyebrow, title, description, breadcrumbs, children, width = 'prose', updated }: PageShellProps) {
  return (
    <div className={`mx-auto px-4 pb-16 pt-6 sm:px-6 ${width === 'wide' ? 'max-w-5xl' : 'max-w-3xl'}`}>
      <Breadcrumbs items={breadcrumbs} />
      <header className="mb-6">
        <p className="section-eyebrow">{eyebrow}</p>
        <h1 className="mt-1.5 text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-3xl">{title}</h1>
        {description ? (
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-600 dark:text-slate-300">{description}</p>
        ) : null}
        {updated ? (
          <p className="mt-2 text-xs font-medium text-slate-400 dark:text-slate-500">Last updated: {updated}</p>
        ) : null}
      </header>
      <div className="legal-prose rounded-2xl border border-slate-200/80 bg-white p-5 shadow-card dark:border-slate-800 dark:bg-slate-900 sm:p-7">
        {children}
      </div>
    </div>
  );
}
