'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BarChart3,
  BookOpen,
  CheckCircle2,
  Info,
  RefreshCw,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react';
import { useLanguage } from '@/components/Providers';
import type {
  DatasetIndexEntry,
  SchemeId,
  SemesterDataset,
} from '@/types/curriculum';
import {
  evaluateSemester,
  type SemesterEvaluation,
} from '@/lib/calculator';
import {
  DEFAULT_THRESHOLDS,
  classifyPercentage,
  classifyResult,
  type Thresholds,
} from '@/lib/result-classification';
import { loadSemesterInput, loadThresholds } from '@/lib/storage';
import {
  calculatorPath,
  getSchemeInfo,
  getSemesterEntries,
  loadSemesterDataset,
} from '@/lib/data-loader';
import { formatMarks, formatPercentage } from '@/lib/format';
import { cn } from '@/lib/cn';
import type { TranslationKey } from '@/lib/translations';
import {
  BAND_BADGE_CLASSES,
  BAND_LABEL_KEYS,
} from '@/components/calculator/labels';

export interface AggregateClientProps {
  schemeId: SchemeId;
  branchId: string;
}

interface SemesterRow {
  entry: DatasetIndexEntry;
  dataset: SemesterDataset;
  evaluation: SemesterEvaluation;
  /** True when marks or elective selections are saved for this semester. */
  entered: boolean;
  /** Maximum marks still attainable from components/groups without a valid entry. */
  remainingMarks: number;
}

/** Maximum marks a student can still gain in one semester. */
function remainingAttainableMarks(evaluation: SemesterEvaluation): number {
  let remaining = 0;
  for (const subjectEval of evaluation.selectedSubjects) {
    for (const comp of subjectEval.components) {
      if (!comp.valid) remaining += comp.max;
    }
  }
  for (const groupEval of evaluation.electives) {
    if (!groupEval.missing) continue;
    const bestOption = groupEval.group.options.reduce((max, option) => Math.max(max, option.totalMaximumMarks), 0);
    remaining += bestOption * groupEval.group.choose;
  }
  return remaining;
}

type RowStatusKey = 'notEntered' | 'inProgress' | 'passed' | 'failed';

const ROW_STATUS: Record<RowStatusKey, { key: TranslationKey; className: string }> = {
  notEntered: {
    key: 'agg.notEntered',
    className: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
  },
  inProgress: {
    key: 'agg.inProgress',
    className: 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300',
  },
  passed: {
    key: 'agg.passed',
    className: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
  },
  failed: {
    key: 'agg.failed',
    className: 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300',
  },
};

function rowStatus(row: SemesterRow): RowStatusKey {
  if (!row.entered) return 'notEntered';
  if (!row.evaluation.complete) return 'inProgress';
  return row.evaluation.allSubjectsPassed ? 'passed' : 'failed';
}

export function AggregateClient({ schemeId, branchId }: AggregateClientProps) {
  const { t } = useLanguage();
  const entries = useMemo(() => getSemesterEntries(schemeId, branchId), [schemeId, branchId]);
  const schemeInfo = getSchemeInfo(schemeId);

  const [rows, setRows] = useState<SemesterRow[] | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [attempt, setAttempt] = useState(0);
  const [thresholds, setThresholds] = useState<Thresholds>({ ...DEFAULT_THRESHOLDS });

  useEffect(() => {
    let cancelled = false;
    setStatus('loading');
    const activeThresholds = loadThresholds();
    setThresholds(activeThresholds);

    Promise.all(
      entries.map(async (entry): Promise<SemesterRow> => {
        const dataset = await loadSemesterDataset(schemeId, branchId, entry.semester);
        const saved = loadSemesterInput(dataset.id);
        const evaluation = evaluateSemester(dataset, saved ?? {}, activeThresholds);
        const hasSelection = Object.values(saved?.selections ?? {}).some(
          (value) => typeof value === 'string' && value.length > 0,
        );
        const entered = saved !== null && (evaluation.hasAnyInput || hasSelection);
        return {
          entry,
          dataset,
          evaluation,
          entered,
          remainingMarks: remainingAttainableMarks(evaluation),
        };
      }),
    )
      .then((loaded) => {
        if (cancelled) return;
        setRows(loaded);
        setStatus('ready');
      })
      .catch((error: unknown) => {
        console.error('Aggregate load failed', error);
        if (!cancelled) setStatus('error');
      });

    return () => {
      cancelled = true;
    };
  }, [entries, schemeId, branchId, attempt]);

  const branchName = rows?.[0]?.dataset.branch ?? entries[0]?.branch ?? branchId;
  const schemeName = rows?.[0]?.dataset.scheme ?? schemeInfo?.name ?? schemeId;
  const totalSemesters = entries.length;
  const totalMarksAll = useMemo(() => {
    if (rows) return rows.reduce((sum, row) => sum + row.dataset.totalMaximumMarks, 0);
    return entries.reduce((sum, entry) => sum + entry.totalMaximumMarks, 0);
  }, [rows, entries]);

  const metrics = useMemo(() => {
    if (!rows) return null;
    const enteredRows = rows.filter((row) => row.entered);
    const completedRows = rows.filter((row) => row.entered && row.evaluation.complete);
    const totalMax = rows.reduce((sum, row) => sum + row.dataset.totalMaximumMarks, 0);
    const totalObtained = rows.reduce((sum, row) => sum + row.evaluation.marksObtained, 0);
    const bestPossibleMarks = rows.reduce(
      (sum, row) => sum + row.evaluation.marksObtained + row.remainingMarks,
      0,
    );
    const completedMax = completedRows.reduce((sum, row) => sum + row.dataset.totalMaximumMarks, 0);
    const completedObtained = completedRows.reduce((sum, row) => sum + row.evaluation.marksObtained, 0);
    const completedPct = completedMax > 0 ? (completedObtained / completedMax) * 100 : null;
    const failedCompleted = completedRows.filter((row) => !row.evaluation.allSubjectsPassed);
    const allCompletedPassed = completedRows.length > 0 && failedCompleted.length === 0;
    const classification =
      completedPct !== null
        ? classifyResult(completedPct, allCompletedPassed, true, thresholds)
        : null;
    const overallProgressPct = totalMax > 0 ? (totalObtained / totalMax) * 100 : null;
    const bestPossiblePct = totalMax > 0 ? (bestPossibleMarks / totalMax) * 100 : null;
    return {
      enteredCount: enteredRows.length,
      completedCount: completedRows.length,
      totalMax,
      totalObtained,
      overallProgressPct,
      bestPossibleMarks,
      bestPossiblePct,
      completedMax,
      completedObtained,
      completedPct,
      failedCompletedCount: failedCompleted.length,
      allCompletedPassed,
      classification,
    };
  }, [rows, thresholds]);

  const bestPossibleBand =
    metrics && metrics.bestPossiblePct !== null
      ? classifyPercentage(metrics.bestPossiblePct, thresholds)
      : null;

  return (
    <div className="mx-auto max-w-5xl px-4 pb-16 pt-6 sm:px-6">
      <div className="mb-5">
        <Link
          href="/#programmes"
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-1 text-sm font-semibold text-slate-600 transition-colors hover:text-indigo-700 dark:text-slate-300 dark:hover:text-indigo-300"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          {t('agg.backHome')}
        </Link>
      </div>

      <header className="mb-6">
        <p className="section-eyebrow">{t('agg.eyebrow')}</p>
        <h1 className="mt-1.5 text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
          {t('agg.title', { branch: branchName })}
        </h1>
        <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          {t('agg.subtitle')}
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          <span className="badge bg-white text-slate-700 ring-1 ring-slate-200 dark:bg-slate-900 dark:text-slate-200 dark:ring-slate-700">
            <BookOpen className="h-3.5 w-3.5 text-indigo-500" aria-hidden="true" />
            {t('agg.programmeTotal', {
              count: totalSemesters,
              marks: formatMarks(totalMarksAll),
            })}
          </span>
          <span className="badge bg-white text-slate-700 ring-1 ring-slate-200 dark:bg-slate-900 dark:text-slate-200 dark:ring-slate-700">
            {schemeName}
          </span>
        </div>
      </header>

      {status === 'loading' ? (
        <div className="card flex flex-col items-center justify-center gap-3 px-6 py-16 text-center">
          <RefreshCw className="h-7 w-7 animate-spin text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
          <p role="status" className="text-sm font-semibold text-slate-600 dark:text-slate-300">
            {t('agg.loading')}
          </p>
        </div>
      ) : status === 'error' || !rows || !metrics ? (
        <div className="card px-5 py-10 text-center" role="alert">
          <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-rose-50 text-rose-600 dark:bg-rose-950/50 dark:text-rose-300">
            <AlertTriangle className="h-6 w-6" aria-hidden="true" />
          </span>
          <p className="mx-auto mt-3 max-w-md text-sm font-medium leading-relaxed text-slate-700 dark:text-slate-200">
            {t('agg.loadError')}
          </p>
          <button type="button" onClick={() => setAttempt((n) => n + 1)} className="btn-primary mt-5">
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            {t('agg.retry')}
          </button>
        </div>
      ) : (
        <div className="space-y-5">
          {metrics.enteredCount === 0 ? (
            <section className="card flex items-start gap-3 px-4 py-4 sm:px-5">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-300">
                <BarChart3 className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">{t('agg.empty.title')}</h2>
                <p className="mt-1 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                  {t('agg.empty.body')}
                </p>
              </div>
            </section>
          ) : null}

          {/* Combined aggregate */}
          <section aria-labelledby="agg-summary-title" className="card overflow-hidden">
            <div className="flex items-center gap-2 border-b border-slate-100 px-4 py-4 dark:border-slate-800 sm:px-5">
              <TrendingUp className="h-4 w-4 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
              <h2 id="agg-summary-title" className="text-base font-bold text-slate-900 dark:text-white">
                {t('agg.summary.title')}
              </h2>
            </div>

            <div className="grid gap-3 px-4 py-4 sm:grid-cols-2 sm:px-5">
              {/* Overall progress */}
              <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/40">
                <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  {t('agg.summary.progressPct')}
                </p>
                <p className="mt-1 text-3xl font-extrabold tabular-nums text-slate-900 dark:text-white">
                  {formatPercentage(metrics.overallProgressPct, 1)}
                </p>
                <div
                  className="mt-2.5 h-2 overflow-hidden rounded-full bg-slate-200/80 dark:bg-slate-800"
                  role="progressbar"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={Math.round(metrics.overallProgressPct ?? 0)}
                  aria-label={t('agg.summary.progressPct')}
                >
                  <div
                    className="h-full rounded-full bg-indigo-500 transition-[width] duration-300"
                    style={{ width: `${Math.min(100, Math.max(0, metrics.overallProgressPct ?? 0))}%` }}
                  />
                </div>
                <p className="mt-2 text-xs font-medium leading-relaxed text-slate-600 dark:text-slate-300">
                  {t('agg.summary.progressFormula', {
                    obtained: formatMarks(metrics.totalObtained),
                    total: formatMarks(metrics.totalMax),
                  })}
                </p>
              </div>

              {/* Completed semesters */}
              <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/40">
                <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  {t('agg.summary.semestersDone')}
                </p>
                <p className="mt-1 text-3xl font-extrabold tabular-nums text-slate-900 dark:text-white">
                  {metrics.completedCount}
                  <span className="text-lg font-bold text-slate-400 dark:text-slate-500"> / {rows.length}</span>
                </p>
                {metrics.completedPct !== null ? (
                  <>
                    <p className="mt-2 text-xs font-bold text-indigo-700 dark:text-indigo-300">
                      {t('agg.summary.completedTitle')}: {formatPercentage(metrics.completedPct, 2)}
                    </p>
                    <p className="mt-1 text-xs font-medium leading-relaxed text-slate-600 dark:text-slate-300">
                      {t('agg.summary.completedFormula', {
                        obtained: formatMarks(metrics.completedObtained),
                        total: formatMarks(metrics.completedMax),
                        count: metrics.completedCount,
                      })}
                    </p>
                  </>
                ) : (
                  <p className="mt-2 text-xs font-medium leading-relaxed text-slate-500 dark:text-slate-400">
                    {t('agg.summary.noCompleted')}
                  </p>
                )}
              </div>

              {/* Indicative band */}
              <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/40">
                <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  {t('agg.summary.band')}
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  {metrics.classification?.bandId ? (
                    <span
                      className={cn(
                        'badge whitespace-nowrap px-3 py-1.5 text-sm',
                        BAND_BADGE_CLASSES[metrics.classification.bandId],
                      )}
                    >
                      {t(BAND_LABEL_KEYS[metrics.classification.bandId])}
                    </span>
                  ) : (
                    <span className="text-sm font-bold text-slate-400 dark:text-slate-500">—</span>
                  )}
                  {metrics.classification ? (
                    <span
                      className={cn(
                        'badge whitespace-nowrap',
                        metrics.allCompletedPassed
                          ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                          : 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300',
                      )}
                    >
                      {t(metrics.allCompletedPassed ? 'agg.passed' : 'agg.failed')}
                    </span>
                  ) : null}
                </div>
                {metrics.classification ? (
                  metrics.allCompletedPassed ? (
                    <p className="mt-2 flex items-start gap-1.5 text-xs font-medium leading-relaxed text-emerald-700 dark:text-emerald-400">
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>{t('agg.summary.allPassed')}</span>
                    </p>
                  ) : (
                    <p className="mt-2 flex items-start gap-1.5 text-xs font-medium leading-relaxed text-rose-700 dark:text-rose-400">
                      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>
                        {t('agg.summary.someFailed')} ({t('agg.summary.failedSemesters')}: {metrics.failedCompletedCount})
                      </span>
                    </p>
                  )
                ) : (
                  <p className="mt-2 text-xs font-medium leading-relaxed text-slate-500 dark:text-slate-400">
                    {t('agg.summary.noCompleted')}
                  </p>
                )}
              </div>

              {/* Best possible */}
              <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-950/40">
                <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                  {t('agg.summary.bestPossible')}
                </p>
                <div className="mt-1 flex flex-wrap items-center gap-2">
                  <p className="text-3xl font-extrabold tabular-nums text-slate-900 dark:text-white">
                    {formatPercentage(metrics.bestPossiblePct, 1)}
                  </p>
                  {bestPossibleBand ? (
                    <span className={cn('badge whitespace-nowrap', BAND_BADGE_CLASSES[bestPossibleBand])}>
                      {t(BAND_LABEL_KEYS[bestPossibleBand])}
                    </span>
                  ) : null}
                </div>
                <p className="mt-2 text-xs font-medium leading-relaxed text-slate-600 dark:text-slate-300">
                  {formatMarks(metrics.bestPossibleMarks)} / {formatMarks(metrics.totalMax)} ·{' '}
                  {t('agg.summary.bestPossibleHint')}
                </p>
              </div>
            </div>

            <div className="space-y-1.5 border-t border-slate-100 bg-slate-50/60 px-4 py-3.5 text-[11px] leading-relaxed text-slate-500 dark:border-slate-800 dark:bg-slate-950/30 dark:text-slate-400 sm:px-5">
              <p className="flex items-start gap-1.5">
                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{t('agg.summary.note')}</span>
              </p>
              <p className="flex items-start gap-1.5">
                <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{t('agg.privacy')}</span>
              </p>
            </div>
          </section>

          {/* Semester table */}
          <section aria-labelledby="agg-table-title" className="card overflow-hidden">
            <div className="border-b border-slate-100 px-4 py-4 dark:border-slate-800 sm:px-5">
              <h2 id="agg-table-title" className="text-base font-bold text-slate-900 dark:text-white">
                {t('agg.table.semester')}
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:border-slate-800 dark:bg-slate-950/40 dark:text-slate-400">
                    <th scope="col" className="px-4 py-3 sm:px-5">{t('agg.table.semester')}</th>
                    <th scope="col" className="px-3 py-3">{t('agg.table.progress')}</th>
                    <th scope="col" className="px-3 py-3">{t('agg.table.marks')}</th>
                    <th scope="col" className="px-3 py-3">{t('agg.table.percent')}</th>
                    <th scope="col" className="px-3 py-3">{t('agg.table.band')}</th>
                    <th scope="col" className="px-3 py-3">{t('agg.table.status')}</th>
                    <th scope="col" className="px-4 py-3 text-right sm:px-5">{t('agg.table.action')}</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => {
                    const statusKey = rowStatus(row);
                    const statusInfo = ROW_STATUS[statusKey];
                    const bandId = row.evaluation.classification.bandId;
                    const href = calculatorPath(schemeId, branchId, row.dataset.semester);
                    const pctProgress =
                      row.evaluation.totalComponents > 0
                        ? (row.evaluation.validComponents / row.evaluation.totalComponents) * 100
                        : 0;
                    return (
                      <tr
                        key={row.dataset.id}
                        className="border-b border-slate-100 last:border-b-0 dark:border-slate-800/80"
                      >
                        <th scope="row" className="px-4 py-3.5 align-middle font-bold sm:px-5">
                          <Link
                            href={href}
                            className="text-indigo-700 underline-offset-2 hover:underline dark:text-indigo-300"
                          >
                            {t('agg.semester', { n: row.dataset.semester })}
                          </Link>
                        </th>
                        <td className="px-3 py-3.5 align-middle">
                          {row.entered ? (
                            <div className="min-w-[130px]">
                              <p className="text-xs font-medium text-slate-600 dark:text-slate-300">
                                {t('agg.components', {
                                  filled: row.evaluation.validComponents,
                                  total: row.evaluation.totalComponents,
                                })}
                              </p>
                              <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                                <div
                                  className="h-full rounded-full bg-indigo-500"
                                  style={{ width: `${Math.min(100, Math.max(0, pctProgress))}%` }}
                                />
                              </div>
                            </div>
                          ) : (
                            <span className="text-xs text-slate-400 dark:text-slate-500">—</span>
                          )}
                        </td>
                        <td className="whitespace-nowrap px-3 py-3.5 align-middle text-xs font-semibold tabular-nums text-slate-700 dark:text-slate-200">
                          {row.entered
                            ? t('agg.marksEntered', {
                                obtained: formatMarks(row.evaluation.marksObtained),
                                max: formatMarks(row.dataset.totalMaximumMarks),
                              })
                            : '—'}
                        </td>
                        <td className="whitespace-nowrap px-3 py-3.5 align-middle text-xs font-bold tabular-nums text-slate-900 dark:text-white">
                          {row.entered ? formatPercentage(row.evaluation.percentage, 2) : '—'}
                        </td>
                        <td className="whitespace-nowrap px-3 py-3.5 align-middle">
                          {row.entered && bandId ? (
                            <span className={cn('badge whitespace-nowrap', BAND_BADGE_CLASSES[bandId])}>
                              {t(BAND_LABEL_KEYS[bandId])}
                            </span>
                          ) : (
                            <span className="text-xs text-slate-400 dark:text-slate-500">—</span>
                          )}
                        </td>
                        <td className="whitespace-nowrap px-3 py-3.5 align-middle">
                          <span className={cn('badge whitespace-nowrap', statusInfo.className)}>
                            {t(statusInfo.key)}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5 text-right align-middle sm:px-5">
                          <Link
                            href={href}
                            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 shadow-sm transition-colors hover:border-indigo-300 hover:text-indigo-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-indigo-700 dark:hover:text-indigo-300"
                          >
                            {t('agg.openSemester')}
                            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="border-t border-slate-100 px-4 py-3 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400 sm:px-5">
              {t('agg.maxMarks', { max: formatMarks(totalMarksAll) })}
            </div>
          </section>

          <div className="flex flex-wrap items-center gap-2">
            <Link href="/#programmes" className="btn-secondary">
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              {t('agg.backCalculator')}
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
