'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { BookOpen, Calculator, HelpCircle, Home, Info, Mail, Monitor, Moon, Sun } from 'lucide-react';
import { useLanguage, useTheme } from './Providers';
import { cn } from '@/lib/cn';
import type { TranslationKey } from '@/lib/translations';

const THEME_ICON = { light: Sun, dark: Moon, system: Monitor } as const;
const THEME_KEY: Record<'light' | 'dark' | 'system', TranslationKey> = {
  light: 'theme.light',
  dark: 'theme.dark',
  system: 'theme.system',
};

function normalizePath(pathname: string | null): string {
  if (!pathname) return '/';
  if (pathname.length > 1 && pathname.endsWith('/')) return pathname.slice(0, -1);
  return pathname;
}

export function SiteHeader() {
  const pathname = normalizePath(usePathname());
  const { language, setLanguage, t } = useLanguage();
  const { theme, cycleTheme } = useTheme();

  const links: Array<{ href: string; label: string; active: boolean; icon: typeof Home }> = [
    { href: '/', label: t('nav.home'), active: pathname === '/', icon: Home },
    {
      href: '/#programmes',
      label: t('nav.programmes'),
      active: pathname.startsWith('/calculator') || pathname.startsWith('/aggregate'),
      icon: Calculator,
    },
    { href: '/guides/', label: t('nav.guides'), active: pathname.startsWith('/guides'), icon: BookOpen },
    { href: '/about/', label: t('nav.about'), active: pathname.startsWith('/about'), icon: Info },
    { href: '/faq/', label: t('nav.faq'), active: pathname.startsWith('/faq'), icon: HelpCircle },
    { href: '/contact/', label: t('nav.contact'), active: pathname.startsWith('/contact'), icon: Mail },
  ];

  const ThemeIcon = THEME_ICON[theme];
  const themeTitle = `${t('theme.label')}: ${t(THEME_KEY[theme])}`;

  return (
    <header className="no-print sticky top-0 z-40 border-b border-slate-200/70 bg-white/85 backdrop-blur-md dark:border-slate-800/80 dark:bg-slate-950/80">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link href="/" className="flex min-w-0 shrink-0 items-center gap-2.5 rounded-xl" aria-label={t('brand')}>
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-indigo-500 to-indigo-700 text-white shadow-sm">
            <Calculator className="h-5 w-5" aria-hidden="true" />
          </span>
          <span className="min-w-0">
            <span className="block whitespace-nowrap text-[15px] font-bold tracking-tight text-slate-900 dark:text-white">
              {t('brand')}
            </span>
            <span className="hidden truncate text-[11px] font-medium text-slate-500 dark:text-slate-400 xl:block">
              {t('tagline')}
            </span>
          </span>
        </Link>

        <nav className="hidden items-center gap-0.5 lg:flex" aria-label="Primary">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              aria-current={link.active ? 'page' : undefined}
              className={cn(
                'whitespace-nowrap rounded-lg px-2.5 py-2 text-sm font-semibold transition-colors',
                link.active
                  ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white',
              )}
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="flex shrink-0 items-center gap-1.5">
          <div
            role="group"
            aria-label={t('lang.label')}
            className="flex items-center rounded-xl border border-slate-200 bg-slate-50 p-0.5 dark:border-slate-700 dark:bg-slate-900"
          >
            <button
              type="button"
              onClick={() => setLanguage('en')}
              aria-pressed={language === 'en'}
              className={cn(
                'rounded-[10px] px-2 py-1.5 text-xs font-bold transition-colors',
                language === 'en'
                  ? 'bg-white text-indigo-700 shadow-sm dark:bg-slate-700 dark:text-white'
                  : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200',
              )}
            >
              EN
            </button>
            <button
              type="button"
              onClick={() => setLanguage('mr')}
              aria-pressed={language === 'mr'}
              lang="mr"
              className={cn(
                'rounded-[10px] px-2 py-1.5 text-xs font-bold transition-colors',
                language === 'mr'
                  ? 'bg-white text-indigo-700 shadow-sm dark:bg-slate-700 dark:text-white'
                  : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200',
              )}
            >
              मराठी
            </button>
          </div>

          <button
            type="button"
            onClick={cycleTheme}
            aria-label={themeTitle}
            title={themeTitle}
            className="grid h-10 w-10 place-items-center rounded-xl border border-slate-200 bg-white text-slate-600 shadow-sm transition-colors hover:bg-slate-50 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <ThemeIcon className="h-[18px] w-[18px]" aria-hidden="true" />
          </button>
        </div>
      </div>

      <nav
        className="no-scrollbar flex items-center gap-1 overflow-x-auto border-t border-slate-100 px-4 py-1.5 dark:border-slate-800/70 lg:hidden"
        aria-label="Mobile"
      >
        {links.map((link) => {
          const Icon = link.icon;
          return (
            <Link
              key={link.href}
              href={link.href}
              aria-current={link.active ? 'page' : undefined}
              className={cn(
                'inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-2 text-sm font-semibold transition-colors',
                link.active
                  ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300'
                  : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800',
              )}
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
              {link.label}
            </Link>
          );
        })}
      </nav>
    </header>
  );
}
