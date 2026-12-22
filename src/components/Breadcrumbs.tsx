import Link from 'next/link';
import { ChevronRight, Home } from 'lucide-react';
import { getSiteUrl } from '@/lib/site';

export interface Crumb {
  label: string;
  href?: string;
}

/**
 * Server-friendly breadcrumb trail with matching BreadcrumbList structured data.
 * The last item is the current page and is not linked.
 */
export function Breadcrumbs({ items, className = '' }: { items: Crumb[]; className?: string }) {
  const base = getSiteUrl();
  const all: Crumb[] = [{ label: 'Home', href: '/' }, ...items];

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: all.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.label,
      ...(item.href ? { item: `${base}${item.href}` } : {}),
    })),
  };

  return (
    <nav aria-label="Breadcrumb" className={`mb-4 text-xs font-medium text-slate-500 dark:text-slate-400 ${className}`}>
      <ol className="flex flex-wrap items-center gap-1.5">
        {all.map((item, index) => {
          const isLast = index === all.length - 1;
          return (
            <li key={`${item.label}-${index}`} className="inline-flex items-center gap-1.5">
              {index > 0 ? <ChevronRight className="h-3.5 w-3.5 text-slate-300 dark:text-slate-600" aria-hidden="true" /> : null}
              {item.href && !isLast ? (
                <Link
                  href={item.href}
                  className="inline-flex items-center gap-1 rounded transition-colors hover:text-indigo-700 dark:hover:text-indigo-300"
                >
                  {index === 0 ? <Home className="h-3.5 w-3.5" aria-hidden="true" /> : null}
                  {item.label}
                </Link>
              ) : (
                <span aria-current="page" className="font-semibold text-slate-700 dark:text-slate-200">
                  {item.label}
                </span>
              )}
            </li>
          );
        })}
      </ol>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
    </nav>
  );
}
