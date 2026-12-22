'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowRight,
  BadgeCheck,
  BookOpen,
  Calculator,
  CalendarDays,
  ChevronDown,
  Clock,
  FileDown,
  Info,
  Languages,
  Layers,
  MousePointerClick,
  Share2,
  ShieldCheck,
  Target,
  WifiOff,
} from 'lucide-react';
import { useLanguage } from '@/components/Providers';
import { AdSlot } from '@/components/ads/AdSlot';
import { GUIDES } from '@/content/guides';
import { ADSENSE_SLOT } from '@/lib/site';
import {
  ACTIVE_SCHEME_IDS,
  aggregatePath,
  calculatorPath,
  findProgrammeScheme,
  getDatasetEntry,
  getSemesterEntries,
  inventory,
} from '@/lib/data-loader';
import { formatIsoDate, formatNumber } from '@/lib/format';
import { cn } from '@/lib/cn';
import type { TranslationKey } from '@/lib/translations';
import type { Programme, SchemeId } from '@/types/curriculum';

/**
 * Category order used by the official MSBTE programme dropdown (K/F scheme).
 * Categories not present in this list are appended alphabetically.
 */
const CATEGORY_ORDER = [
  'Aeronautical',
  'Bamboo',
  'Chemical',
  'Civil',
  'Computer',
  'Electrical',
  'Electronics',
  'Instrumentation',
  'Mechanical',
  'Metallurgical',
  'Mining',
  'Printing',
  'Textile',
  'Architecture',
  'Agriculture',
  'Dress',
  'Food',
  'Medical',
  'Polymer',
  'Travel',
  'Hotel Management',
  'Surface Coating',
];

/** Official-style labels for the two schemes offered on the site (K and F only). */
const SCHEME_OPTION_KEYS: Record<'k-scheme' | 'f-scheme', TranslationKey> = {
  'k-scheme': 'home.schemeOption.k',
  'f-scheme': 'home.schemeOption.f',
};

const SCHEME_DESC_KEYS: Record<'k-scheme' | 'f-scheme', TranslationKey> = {
  'k-scheme': 'home.scheme.k.desc',
  'f-scheme': 'home.scheme.f.desc',
};

function categoryRank(category: string): number {
  const index = CATEGORY_ORDER.indexOf(category);
  return index === -1 ? CATEGORY_ORDER.length : index;
}

interface ProgrammeGroup {
  category: string;
  items: Programme[];
}

const HOME_FAQS: Array<{ q: string; a: string }> = [
  {
    q: 'How is my MSBTE percentage calculated?',
    a: 'The calculator adds the marks you enter across all selected subjects and divides the total by the official semester maximum marks, then multiplies by 100. For electives, only the option you choose is counted.',
  },
  {
    q: 'Is this an official MSBTE website?',
    a: 'No. This is an independent educational tool. Always confirm your official result with your institute and the official MSBTE result portal.',
  },
  {
    q: 'Are the Distinction, First Class and Pass bands official?',
    a: 'No. The percentage bands are indicative and configurable for study planning. Whether a subject is passed is decided using the pass rules recorded from the official scheme table.',
  },
  {
    q: 'Is my data private?',
    a: 'Yes. Your marks and preferences are stored only in your browser on your device and are never uploaded. You can clear them any time with the Reset option.',
  },
  {
    q: 'Which schemes and programmes are supported?',
    a: 'Verified K-Scheme and F-Scheme semester data is published. Only semesters with verified official tables appear; annual-pattern programmes are marked accordingly.',
  },
];

function groupProgrammes(programmes: Programme[]): ProgrammeGroup[] {
  const map = new Map<string, Programme[]>();
  for (const programme of programmes) {
    const list = map.get(programme.category);
    if (list) list.push(programme);
    else map.set(programme.category, [programme]);
  }
  return [...map.entries()]
    .map(([category, items]) => ({
      category,
      items: [...items].sort((a, b) =>
        a.officialName.localeCompare(b.officialName, 'en', { sensitivity: 'base' }),
      ),
    }))
    .sort(
      (a, b) =>
        categoryRank(a.category) - categoryRank(b.category) ||
        a.category.localeCompare(b.category, 'en', { sensitivity: 'base' }),
    );
}

export function HomeClient() {
  const { t, language } = useLanguage();
  const [schemeId, setSchemeId] = useState<SchemeId>('k-scheme');
  const [branchId, setBranchId] = useState('');
  const [semesterValue, setSemesterValue] = useState('');

  const stats = inventory.meta.stats;
  const snapshot = formatIsoDate(stats.retrievedAt, language);

  const activeSchemeId: 'k-scheme' | 'f-scheme' = schemeId === 'f-scheme' ? 'f-scheme' : 'k-scheme';
  const schemeInfo = inventory.schemes.find((s) => s.id === activeSchemeId)!;
  const schemeCounts = inventory.meta.schemeCounts[activeSchemeId];

  const programmeGroups = useMemo(() => {
    const list = inventory.programmes.filter((p) => p.schemes.some((s) => s.id === schemeId));
    return groupProgrammes(list);
  }, [schemeId]);

  // Programme ids can repeat across schemes (for example K-Scheme and F-Scheme
  // both list Computer Engineering), so resolve the programme together with the
  // selected scheme instead of by id alone.
  const selected = useMemo(
    () => (branchId ? findProgrammeScheme(schemeId, branchId) ?? null : null),
    [branchId, schemeId],
  );
  const selectedProgramme = selected?.programme ?? null;
  const selectedScheme = selected?.scheme ?? null;
  const verified = selectedScheme?.verificationStatus === 'verified';
  const annual = selectedScheme?.verificationStatus === 'not-available-semester';

  const semesterEntries = useMemo(
    () => (branchId && verified ? getSemesterEntries(schemeId, branchId) : []),
    [branchId, schemeId, verified],
  );

  const selectedEntry = useMemo(() => {
    const semester = Number(semesterValue);
    if (!branchId || !semesterValue || !Number.isInteger(semester)) return undefined;
    return getDatasetEntry(schemeId, branchId, semester);
  }, [branchId, schemeId, semesterValue]);

  const handleSchemeChange = (value: string) => {
    setSchemeId(value === 'f-scheme' ? 'f-scheme' : 'k-scheme');
    setBranchId('');
    setSemesterValue('');
  };

  const handleProgrammeChange = (value: string) => {
    setBranchId(value);
    setSemesterValue('');
  };

  const directoryByScheme = useMemo(() => {
    const out: Record<'k-scheme' | 'f-scheme', Programme[]> = { 'k-scheme': [], 'f-scheme': [] };
    for (const id of ACTIVE_SCHEME_IDS) {
      if (id !== 'k-scheme' && id !== 'f-scheme') continue;
      const list = inventory.programmes.filter((p) => p.schemes.some((s) => s.id === id));
      out[id] = groupProgrammes(list).flatMap((group) => group.items);
    }
    return out;
  }, []);

  const trustItems: Array<{ icon: typeof ShieldCheck; label: string }> = [
    { icon: BadgeCheck, label: t('home.trust.verified') },
    { icon: WifiOff, label: t('home.trust.offline') },
    { icon: ShieldCheck, label: t('home.trust.private') },
    { icon: Languages, label: t('home.trust.bilingual') },
  ];

  const statTiles: Array<{ value: string; label: string; icon: typeof Calculator; tone: string }> = [
    {
      value: formatNumber(stats.verifiedDatasets),
      label: t('home.stat.semesters'),
      icon: Calculator,
      tone: 'bg-[#E7F0F5] text-[#286090] dark:bg-sky-950/60 dark:text-sky-300',
    },
    {
      value: formatNumber(stats.verifiedProgrammeSchemes),
      label: t('home.stat.programmes'),
      icon: BookOpen,
      tone: 'bg-sky-50 text-sky-600 dark:bg-sky-950/60 dark:text-sky-300',
    },
    {
      value: formatNumber(stats.verifiedSubjectsIncludingElectiveOptions),
      label: t('home.stat.subjects'),
      icon: Layers,
      tone: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-300',
    },
    {
      value: formatNumber(ACTIVE_SCHEME_IDS.length),
      label: t('home.stat.schemes'),
      icon: ShieldCheck,
      tone: 'bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-300',
    },
  ];

  const steps: Array<{ icon: typeof MousePointerClick; title: string; body: string }> = [
    { icon: MousePointerClick, title: t('home.how.step1.title'), body: t('home.how.step1.body') },
    { icon: Calculator, title: t('home.how.step2.title'), body: t('home.how.step2.body') },
    { icon: Share2, title: t('home.how.step3.title'), body: t('home.how.step3.body') },
  ];

  const featureCards: Array<{
    icon: typeof BadgeCheck;
    title: string;
    body: string;
    tone: string;
  }> = [
    {
      icon: BadgeCheck,
      title: t('home.features.official.title'),
      body: t('home.features.official.body'),
      tone: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-300',
    },
    {
      icon: WifiOff,
      title: t('home.features.offline.title'),
      body: t('home.features.offline.body'),
      tone: 'bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-300',
    },
    {
      icon: Target,
      title: t('home.features.target.title'),
      body: t('home.features.target.body'),
      tone: 'bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-300',
    },
    {
      icon: Layers,
      title: t('home.features.aggregate.title'),
      body: t('home.features.aggregate.body'),
      tone: 'bg-sky-50 text-sky-600 dark:bg-sky-950/60 dark:text-sky-300',
    },
    {
      icon: Languages,
      title: t('home.features.language.title'),
      body: t('home.features.language.body'),
      tone: 'bg-violet-50 text-violet-600 dark:bg-violet-950/60 dark:text-violet-300',
    },
    {
      icon: FileDown,
      title: t('home.features.export.title'),
      body: t('home.features.export.body'),
      tone: 'bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-300',
    },
  ];

  const openHref = selectedEntry
    ? calculatorPath(schemeId, selectedEntry.branchId, selectedEntry.semester)
    : null;

  const semesterDisabled = !selectedProgramme || !verified || !selectedScheme;

  return (
    <>
      {/* Official MSBTE-style banner */}
      <section className="border-b border-slate-200/80 bg-[#E7F0F5] dark:border-slate-800 dark:bg-slate-900">
        <div className="mx-auto flex max-w-6xl flex-col items-center gap-4 px-4 py-5 sm:flex-row sm:gap-6 sm:px-6 sm:py-6">
          <img
            src="/images/msbte-logo.jpg"
            alt={t('home.banner.logoAlt')}
            width={100}
            height={100}
            className="h-[84px] w-[84px] shrink-0 rounded-full border border-slate-200 bg-white object-contain p-1 shadow-[0_0_5px_5px_rgba(0,0,0,0.18)] sm:h-[100px] sm:w-[100px]"
          />
          <div className="min-w-0 text-center sm:text-left">
            <p className="text-xl font-bold leading-snug tracking-tight text-slate-900 dark:text-white sm:text-2xl">
              {t('home.banner.institution')}
            </p>
            <p className="mt-1.5 text-base font-bold leading-snug text-[#007bff] sm:text-[22px]">
              {t('home.banner.subtitle')}
            </p>
          </div>
        </div>
        <div className="border-t border-[#d5e3ec] bg-white/60 px-4 py-1.5 text-center dark:border-slate-800 dark:bg-slate-950/40">
          <p className="mx-auto max-w-4xl text-[11px] font-medium leading-relaxed text-slate-600 dark:text-slate-400">
            {t('home.banner.note')}
          </p>
        </div>
      </section>

      {/* Official-style scheme / programme / semester search panel */}
      <section
        id="programmes"
        aria-labelledby="curriculum-search-title"
        className="mx-auto max-w-5xl scroll-mt-24 px-4 pt-8 sm:px-6 sm:pt-10"
      >
        <div className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-[2px_2px_15px_0_rgba(0,0,0,0.12)] dark:border-slate-800 dark:bg-slate-900">
          <div className="border-b border-slate-300/70 bg-[#dfdfdf] px-4 py-3 text-center dark:border-slate-700 dark:bg-slate-800">
            <h1
              id="curriculum-search-title"
              className="text-lg font-bold leading-snug text-slate-900 dark:text-white sm:text-xl"
            >
              {t('home.search.title')}
            </h1>
          </div>

          <div className="px-4 py-5 sm:px-8 sm:py-6">
            <p className="mx-auto mb-5 max-w-2xl text-center text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              {t('home.search.subtitle')}
            </p>

            <div className="mx-auto grid max-w-3xl gap-4">
              {/* Scheme */}
              <div className="grid items-center gap-1.5 md:grid-cols-[180px_1fr] md:gap-4">
                <label
                  htmlFor="msbte-scheme"
                  className="text-sm font-bold text-slate-800 dark:text-slate-200 md:text-right"
                >
                  {t('home.search.schemeLabel')}
                </label>
                <div>
                  <select
                    id="msbte-scheme"
                    value={activeSchemeId}
                    onChange={(event) => handleSchemeChange(event.target.value)}
                    className="msbte-select"
                  >
                    <option value="k-scheme">{t('home.schemeOption.k')}</option>
                    <option value="f-scheme">{t('home.schemeOption.f')}</option>
                  </select>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                    {t(SCHEME_DESC_KEYS[activeSchemeId])}
                  </p>
                </div>
              </div>

              {/* Programme / Course */}
              <div className="grid items-center gap-1.5 md:grid-cols-[180px_1fr] md:gap-4">
                <label
                  htmlFor="msbte-programme"
                  className="text-sm font-bold text-slate-800 dark:text-slate-200 md:text-right"
                >
                  {t('home.search.programmeLabel')}
                </label>
                <select
                  id="msbte-programme"
                  value={branchId}
                  onChange={(event) => handleProgrammeChange(event.target.value)}
                  className="msbte-select"
                  aria-describedby="msbte-programme-hint"
                >
                  <option value="">{t('home.search.programmePlaceholder')}</option>
                  {programmeGroups.map((group) => (
                    <optgroup key={group.category} label={group.category}>
                      {group.items.map((programme) => {
                        const scheme = programme.schemes.find((s) => s.id === schemeId);
                        return (
                          <option key={programme.id} value={programme.id}>
                            {programme.officialName}
                            {scheme?.verificationStatus === 'not-available-semester'
                              ? ` (${t('home.programme.annualBadge')})`
                              : ''}
                          </option>
                        );
                      })}
                    </optgroup>
                  ))}
                </select>
              </div>

              {/* Semester */}
              <div className="grid items-center gap-1.5 md:grid-cols-[180px_1fr] md:gap-4">
                <label
                  htmlFor="msbte-semester"
                  className="text-sm font-bold text-slate-800 dark:text-slate-200 md:text-right"
                >
                  {t('home.search.semesterLabel')}
                </label>
                <select
                  id="msbte-semester"
                  value={semesterValue}
                  onChange={(event) => setSemesterValue(event.target.value)}
                  disabled={semesterDisabled}
                  className="msbte-select"
                >
                  <option value="">
                    {!selectedProgramme
                      ? t('home.search.semesterUnavailable')
                      : annual
                        ? t('home.search.semesterAnnual')
                        : t('home.search.semesterPlaceholder')}
                  </option>
                  {(selectedScheme?.availableSemesters ?? []).map((semester) => (
                    <option key={semester} value={String(semester)}>
                      {t('home.search.semesterOption', { n: semester })}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Actions */}
            <div className="mx-auto mt-5 flex max-w-3xl flex-col gap-2.5 sm:flex-row sm:flex-wrap md:pl-[196px]">
              {openHref ? (
                <Link
                  href={openHref}
                  className="btn bg-[#337ab7] px-5 text-white shadow-sm hover:bg-[#286090] active:bg-[#204d74]"
                >
                  <Calculator className="h-4 w-4" aria-hidden="true" />
                  <span>{t('home.search.open')}</span>
                  {selectedEntry ? (
                    <span className="font-extrabold">
                      · {t('home.search.semesterOption', { n: selectedEntry.semester })}
                    </span>
                  ) : null}
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              ) : (
                <button
                  type="button"
                  disabled
                  className="btn bg-[#337ab7] px-5 text-white shadow-sm"
                >
                  <Calculator className="h-4 w-4" aria-hidden="true" />
                  <span>{t('home.search.open')}</span>
                </button>
              )}

              {selectedProgramme && verified ? (
                <Link
                  href={aggregatePath(schemeId, selectedProgramme.id)}
                  className="btn border border-[#337ab7]/40 bg-white px-5 text-[#286090] shadow-sm hover:bg-[#E7F0F5] active:bg-sky-100 dark:border-sky-700 dark:bg-slate-900 dark:text-sky-300 dark:hover:bg-slate-800"
                >
                  <Layers className="h-4 w-4" aria-hidden="true" />
                  {t('home.search.aggregate')}
                </Link>
              ) : null}
            </div>

            {!selectedProgramme ? (
              <p
                id="msbte-programme-hint"
                className="mx-auto mt-4 flex max-w-3xl items-start gap-2 text-xs leading-relaxed text-slate-500 dark:text-slate-400 md:pl-[196px]"
              >
                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#337ab7] dark:text-sky-400" aria-hidden="true" />
                <span>{t('home.search.selectHint')}</span>
              </p>
            ) : null}

            {selectedProgramme && annual ? (
              <div className="mx-auto mt-5 flex max-w-3xl items-start gap-2.5 rounded-md border border-amber-200 bg-amber-50/80 px-3.5 py-3 text-sm leading-relaxed text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/25 dark:text-amber-200 md:ml-[196px]">
                <CalendarDays className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <p>
                  <strong className="font-bold">{t('home.programme.annualBadge')}:</strong>{' '}
                  {t('home.programme.annualNote')}
                </p>
              </div>
            ) : null}

            {/* Selected programme: official-style semester summary table */}
            {selectedProgramme && verified && semesterEntries.length > 0 ? (
              <div className="mx-auto mt-6 max-w-4xl">
                <div className="overflow-hidden rounded-md border border-slate-300 dark:border-slate-700">
                  <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 bg-[#337ab7] px-3.5 py-2.5 text-white">
                    <p className="text-sm font-bold">
                      {t('home.search.overviewTitle', { programme: selectedProgramme.name })}
                    </p>
                    <p className="text-xs font-medium text-sky-100">
                      {t('home.search.verifiedMeta', {
                        scheme: schemeInfo.name,
                        year: selectedScheme?.academicYear ?? '—',
                      })}
                    </p>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[540px] border-collapse text-left text-sm">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase tracking-wide text-slate-600 dark:border-slate-800 dark:bg-slate-950/50 dark:text-slate-300">
                          <th scope="col" className="px-3.5 py-2.5">
                            {t('home.search.semesterLabel')}
                          </th>
                          <th scope="col" className="px-3 py-2.5 text-center">
                            {t('home.search.col.subjects')}
                          </th>
                          <th scope="col" className="px-3 py-2.5 text-center">
                            {t('home.search.col.electives')}
                          </th>
                          <th scope="col" className="px-3 py-2.5 text-right">
                            {t('home.search.col.maxMarks')}
                          </th>
                          <th scope="col" className="px-3 py-2.5 text-center">
                            {t('home.search.col.credits')}
                          </th>
                          <th scope="col" className="px-3.5 py-2.5 text-right">
                            {t('home.search.col.action')}
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {semesterEntries.map((entry, index) => {
                          const isActive = Number(semesterValue) === entry.semester;
                          return (
                            <tr
                              key={entry.semester}
                              className={cn(
                                'border-t border-slate-200 transition-colors dark:border-slate-800',
                                index % 2 === 1 && 'bg-slate-50/70 dark:bg-slate-950/30',
                                isActive && 'bg-[#E7F0F5] dark:bg-sky-950/40',
                              )}
                            >
                              <td className="whitespace-nowrap px-3.5 py-2.5 font-bold text-slate-900 dark:text-white">
                                {t('home.search.semesterOption', { n: entry.semester })}
                              </td>
                              <td
                                className="px-3 py-2.5 text-center tabular-nums text-slate-700 dark:text-slate-200"
                                title={t('home.search.subjectsHint')}
                              >
                                {entry.subjects}
                              </td>
                              <td className="px-3 py-2.5 text-center tabular-nums text-slate-700 dark:text-slate-200">
                                {entry.electiveGroups}
                              </td>
                              <td className="px-3 py-2.5 text-right font-semibold tabular-nums text-slate-900 dark:text-white">
                                {formatNumber(entry.totalMaximumMarks)}
                              </td>
                              <td className="px-3 py-2.5 text-center tabular-nums text-slate-700 dark:text-slate-200">
                                {entry.totalCredits}
                              </td>
                              <td className="px-3.5 py-2.5 text-right">
                                <Link
                                  href={calculatorPath(schemeId, selectedProgramme.id, entry.semester)}
                                  className="inline-flex min-h-[34px] items-center gap-1 rounded-md border border-[#337ab7]/40 bg-white px-2.5 py-1 text-xs font-bold text-[#286090] transition-colors hover:border-[#337ab7] hover:bg-[#337ab7] hover:text-white dark:border-sky-700 dark:bg-slate-900 dark:text-sky-300 dark:hover:bg-sky-700 dark:hover:text-white"
                                >
                                  {t('common.open')}
                                  <ArrowRight className="h-3 w-3" aria-hidden="true" />
                                </Link>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
                <p className="mt-2 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                  {t('home.search.subjectsHint')}
                </p>
              </div>
            ) : null}
          </div>
        </div>

        {/* Trust items + verified-data stats */}
        <div className="mt-7">
          <ul className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-sm font-medium text-slate-600 dark:text-slate-300">
            {trustItems.map((item) => (
              <li key={item.label} className="flex items-center gap-2">
                <item.icon className="h-4 w-4 shrink-0 text-[#337ab7] dark:text-sky-400" aria-hidden="true" />
                {item.label}
              </li>
            ))}
          </ul>
          <dl className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
            {statTiles.map((tile) => (
              <div
                key={tile.label}
                className="flex items-center gap-3 rounded-xl border border-slate-200/80 bg-white px-3.5 py-3 shadow-sm dark:border-slate-800 dark:bg-slate-900"
              >
                <span className={cn('inline-grid h-10 w-10 shrink-0 place-items-center rounded-xl', tile.tone)}>
                  <tile.icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <dd className="text-xl font-extrabold leading-tight tracking-tight tabular-nums text-slate-900 dark:text-white">
                    {tile.value}
                  </dd>
                  <dt className="text-[11px] font-semibold leading-snug text-slate-500 dark:text-slate-400">
                    {tile.label}
                  </dt>
                </div>
              </div>
            ))}
          </dl>
          <p className="mt-2.5 text-center text-[11px] font-medium text-slate-400 dark:text-slate-500">
            {t('home.stats.snapshot', { date: snapshot })}
          </p>
        </div>
      </section>

      {/* Official-style programme directory (K-Scheme and F-Scheme only) */}
      <section id="directory" className="mx-auto max-w-6xl scroll-mt-24 px-4 py-10 sm:px-6 sm:py-12">
        <div className="max-w-2xl">
          <p className="section-eyebrow">{t('home.directory.eyebrow')}</p>
          <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
            {t('home.directory.title')}
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300 sm:text-base">
            {t('home.directory.subtitle')}
          </p>
        </div>

        {ACTIVE_SCHEME_IDS.map((id) => {
          if (id !== 'k-scheme' && id !== 'f-scheme') return null;
          const info = inventory.schemes.find((s) => s.id === id)!;
          const counts = inventory.meta.schemeCounts[id];
          const programmes = directoryByScheme[id];
          return (
            <div
              key={id}
              className="mt-5 overflow-hidden rounded-lg border border-slate-200 bg-white shadow-[2px_2px_15px_0_rgba(0,0,0,0.10)] dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b border-slate-300/70 bg-[#dfdfdf] px-4 py-2.5 dark:border-slate-700 dark:bg-slate-800">
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  {t(SCHEME_OPTION_KEYS[id])}
                </h3>
                <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  {t('home.scheme.supported', { count: counts.programmes, datasets: counts.datasets })}
                </p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[760px] border-collapse text-left text-sm">
                  <thead>
                    <tr className="bg-[#337ab7] text-[11px] font-bold uppercase tracking-wide text-white">
                      <th scope="col" className="w-[84px] px-3.5 py-2.5">
                        {t('home.directory.col.code')}
                      </th>
                      <th scope="col" className="px-3 py-2.5">
                        {t('home.directory.col.programme')}
                      </th>
                      <th scope="col" className="w-[130px] px-3 py-2.5">
                        {t('home.directory.col.category')}
                      </th>
                      <th scope="col" className="w-[290px] px-3 py-2.5">
                        {t('home.directory.col.semesters')}
                      </th>
                      <th scope="col" className="w-[120px] px-3.5 py-2.5 text-right">
                        {t('home.directory.col.aggregate')}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {programmes.map((programme, index) => {
                      const scheme = programme.schemes.find((s) => s.id === id);
                      if (!scheme) return null;
                      const isVerified = scheme.verificationStatus === 'verified';
                      return (
                        <tr
                          key={`${id}:${programme.id}`}
                          className={cn(
                            'border-t border-slate-200 align-top dark:border-slate-800',
                            index % 2 === 1 && 'bg-slate-50/70 dark:bg-slate-950/30',
                          )}
                        >
                          <td className="whitespace-nowrap px-3.5 py-3 font-extrabold text-[#286090] dark:text-sky-300">
                            {scheme.programmeCode}
                          </td>
                          <td className="px-3 py-3">
                            <span className="block font-semibold leading-snug text-slate-900 dark:text-white">
                              {programme.name}
                            </span>
                            <span className="mt-0.5 block text-xs leading-snug text-slate-500 dark:text-slate-400">
                              {programme.officialName}
                            </span>
                          </td>
                          <td className="px-3 py-3 text-xs text-slate-600 dark:text-slate-300">
                            {programme.category}
                          </td>
                          <td className="px-3 py-3">
                            {isVerified ? (
                              <div
                                className="flex flex-wrap gap-1.5"
                                role="group"
                                aria-label={t('home.selector.semesterLabel')}
                              >
                                {scheme.availableSemesters.map((semester) => {
                                  const entry = getDatasetEntry(id, programme.id, semester);
                                  return (
                                    <Link
                                      key={semester}
                                      href={calculatorPath(id, programme.id, semester)}
                                      title={
                                        entry
                                          ? `${t('calc.meta.marks', { marks: entry.totalMaximumMarks })} · ${t('calc.meta.credits', { credits: entry.totalCredits })}`
                                          : undefined
                                      }
                                      className="inline-flex min-h-[34px] items-center justify-center rounded-md border border-[#337ab7]/35 bg-[#E7F0F5]/70 px-2.5 py-1 text-xs font-bold text-[#286090] transition-colors hover:border-[#337ab7] hover:bg-[#337ab7] hover:text-white dark:border-sky-800 dark:bg-sky-950/40 dark:text-sky-300 dark:hover:bg-sky-700 dark:hover:text-white"
                                    >
                                      {t('common.semesterShort', { n: semester })}
                                    </Link>
                                  );
                                })}
                              </div>
                            ) : (
                              <span className="badge bg-amber-50 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300">
                                <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
                                {t('home.programme.annualBadge')}
                              </span>
                            )}
                          </td>
                          <td className="px-3.5 py-3 text-right">
                            {isVerified ? (
                              <Link
                                href={aggregatePath(id, programme.id)}
                                className="inline-flex min-h-[34px] items-center gap-1 rounded-md px-1.5 py-1 text-xs font-bold text-[#286090] underline-offset-2 transition-colors hover:text-[#204d74] hover:underline dark:text-sky-300 dark:hover:text-sky-200"
                              >
                                <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                                {t('home.directory.viewAggregate')}
                              </Link>
                            ) : (
                              <span className="text-xs text-slate-400 dark:text-slate-500">—</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          );
        })}

        <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-slate-200 bg-white/80 px-3.5 py-3 text-xs leading-relaxed text-slate-600 dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-300">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#337ab7] dark:text-sky-400" aria-hidden="true" />
          <p>
            <strong className="font-bold text-slate-900 dark:text-white">{t('home.annual.title')}:</strong>{' '}
            {t('home.annual.body')}
          </p>
        </div>
      </section>

      {/* How it works */}
      <section className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
        <p className="section-eyebrow">{t('home.how.eyebrow')}</p>
        <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
          {t('home.how.title')}
        </h2>
        <ol className="mt-6 grid gap-4 md:grid-cols-3">
          {steps.map((step, index) => (
            <li key={step.title} className="card relative p-5">
              <div className="flex items-center gap-3">
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-[#E7F0F5] text-[#286090] dark:bg-sky-950/60 dark:text-sky-300">
                  <step.icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <span className="text-xs font-extrabold uppercase tracking-[0.14em] text-slate-400 dark:text-slate-500">
                  0{index + 1}
                </span>
              </div>
              <h3 className="mt-4 text-base font-bold text-slate-900 dark:text-white">{step.title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-500 dark:text-slate-400">{step.body}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* Educational guides */}
      <section
        id="guides"
        aria-labelledby="home-guides-title"
        className="scroll-mt-24 border-t border-slate-200/70 bg-white/70 dark:border-slate-800/80 dark:bg-slate-900/30"
      >
        <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="max-w-2xl">
              <p className="section-eyebrow">Guides &amp; learning</p>
              <h2
                id="home-guides-title"
                className="mt-2 text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-3xl"
              >
                Understand your MSBTE marks
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300 sm:text-base">
                Original, plain-English guides on percentages, passing criteria, grading and schemes — written from the
                same verified scheme tables that power the calculator.
              </p>
            </div>
            <Link
              href="/guides/"
              className="inline-flex items-center gap-1.5 text-sm font-bold text-indigo-700 hover:underline dark:text-indigo-300"
            >
              All {GUIDES.length} guides
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>

          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {GUIDES.slice(0, 6).map((guide) => (
              <article key={guide.slug} className="card flex flex-col p-5">
                <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.12em] text-indigo-600 dark:text-indigo-400">
                  <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Guide</span>
                  <span className="ml-auto inline-flex items-center gap-1 text-slate-400 dark:text-slate-500">
                    <Clock className="h-3 w-3" aria-hidden="true" />
                    {guide.readMinutes} min
                  </span>
                </div>
                <h3 className="mt-2 text-base font-extrabold leading-snug tracking-tight text-slate-900 dark:text-white">
                  <Link href={`/guides/${guide.slug}/`} className="hover:text-indigo-700 dark:hover:text-indigo-300">
                    {guide.title}
                  </Link>
                </h3>
                <p className="mt-1.5 flex-1 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                  {guide.excerpt}
                </p>
                <Link
                  href={`/guides/${guide.slug}/`}
                  className="mt-3 inline-flex items-center gap-1 text-sm font-bold text-indigo-700 hover:underline dark:text-indigo-300"
                >
                  Read guide
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Homepage FAQ */}
      <section id="faq" aria-labelledby="home-faq-title" className="mx-auto max-w-6xl scroll-mt-24 px-4 py-10 sm:px-6 sm:py-14">
        <div className="grid gap-8 lg:grid-cols-[0.85fr_1.15fr]">
          <div>
            <p className="section-eyebrow">Questions</p>
            <h2
              id="home-faq-title"
              className="mt-2 text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-3xl"
            >
              Frequently asked questions
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300 sm:text-base">
              Quick answers about how the calculator works and how your marks are handled.
            </p>
            <Link
              href="/faq/"
              className="mt-4 inline-flex items-center gap-1.5 text-sm font-bold text-indigo-700 hover:underline dark:text-indigo-300"
            >
              See all questions
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
          <div className="space-y-3">
            {HOME_FAQS.map((item) => (
              <details
                key={item.q}
                className="group rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm dark:border-slate-800 dark:bg-slate-900"
              >
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-bold text-slate-900 dark:text-white [&::-webkit-details-marker]:hidden">
                  <span>{item.q}</span>
                  <ChevronDown
                    className="h-4 w-4 shrink-0 text-slate-400 transition-transform group-open:rotate-180"
                    aria-hidden="true"
                  />
                </summary>
                <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">{item.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* Discreet, policy-compliant ad placement — renders only when configured. */}
      <div className="mx-auto max-w-4xl px-4 sm:px-6">
        <AdSlot slot={ADSENSE_SLOT} label="Advertisement" />
      </div>

      {/* Features */}
      <section className="border-y border-slate-200/70 bg-white/70 dark:border-slate-800/80 dark:bg-slate-900/30">
        <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
          <p className="section-eyebrow">{t('home.features.eyebrow')}</p>
          <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
            {t('home.features.title')}
          </h2>
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {featureCards.map((feature) => (
              <div key={feature.title} className="card p-5">
                <span className={cn('inline-grid h-10 w-10 place-items-center rounded-xl', feature.tone)}>
                  <feature.icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <h3 className="mt-4 text-base font-bold text-slate-900 dark:text-white">{feature.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-500 dark:text-slate-400">{feature.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Disclaimer */}
      <section className="mx-auto max-w-6xl px-4 pt-8 sm:px-6">
        <div className="flex items-start gap-3 rounded-2xl border border-slate-200 bg-slate-100/70 p-4 text-sm leading-relaxed text-slate-600 dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-300 sm:p-5">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-500" aria-hidden="true" />
          <p>
            <strong className="font-bold text-slate-900 dark:text-white">{t('home.disclaimer.title')}:</strong>{' '}
            {t('home.disclaimer.body')}
          </p>
        </div>
      </section>
    </>
  );
}
