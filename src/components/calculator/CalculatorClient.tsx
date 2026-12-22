'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  BookOpen,
  Calculator as CalculatorIcon,
  CheckCircle2,
  ExternalLink,
  ListChecks,
  RefreshCw,
  ShieldCheck,
  Target,
} from 'lucide-react';
import { useLanguage } from '@/components/Providers';
import type { ComponentKey, SchemeId, SemesterDataset } from '@/types/curriculum';
import {
  evaluateSemester,
  evaluateTarget,
  type MarksInput,
  type SelectionInput,
  type TargetAnalysis,
} from '@/lib/calculator';
import {
  DEFAULT_THRESHOLDS,
  type Thresholds,
} from '@/lib/result-classification';
import {
  DEFAULT_TARGET_PERCENTAGE,
  clearPlanBase,
  clearSemesterState,
  loadPlanBase,
  loadSemesterState,
  loadTargetPercentage,
  loadThresholds,
  savePlanBase,
  saveSemesterState,
  saveTargetPercentage,
  saveThresholds,
} from '@/lib/storage';
import {
  aggregatePath,
  clearDatasetCache,
  getDatasetEntry,
  getSchemeInfo,
  loadSemesterDataset,
} from '@/lib/data-loader';
import { exportReportAsImage, exportReportAsPdf } from '@/lib/export';
import { formatIsoDate, formatMarks, formatPercentage } from '@/lib/format';
import { cn } from '@/lib/cn';
import { SubjectCard } from './SubjectCard';
import { ElectiveGroupCard } from './ElectiveGroupCard';
import { SummaryCard } from './SummaryCard';
import { BandsPanel } from './BandsPanel';
import { ActionsCard, ResetConfirmDialog } from './ActionsCard';
import { TargetPanel } from './TargetPanel';
import { ResultReport } from './ResultReport';
import {
  BAND_LABEL_KEYS,
  OVERALL_STATUS_CLASSES,
  OVERALL_STATUS_KEYS,
} from './labels';

export interface CalculatorClientProps {
  schemeId: SchemeId;
  branchId: string;
  semester: number;
}

type ExportKind = 'pdf' | 'image';

/**
 * Snapshot of the marks the user had before "Save assumed marks" filled the
 * balanced plan. Changing the target percentage restores this snapshot so a
 * fresh plan and Save button can be generated for the new target.
 */
interface AppliedPlan {
  baseMarks: MarksInput;
  target: number;
}

function marksWithPlan(base: MarksInput, plans: TargetAnalysis['subjectPlans']): MarksInput {
  const next: MarksInput = { ...base };
  for (const plan of plans) {
    if (plan.components.length === 0) continue;
    const current = { ...(next[plan.subjectId] ?? {}) };
    for (const comp of plan.components) {
      current[comp.componentKey] = String(comp.suggested);
    }
    next[plan.subjectId] = current;
  }
  return next;
}

/** Value-level comparison of raw marks (used to validate a stored plan base). */
function marksEqual(a: MarksInput, b: MarksInput): boolean {
  const aSubjects = Object.keys(a);
  const bSubjects = Object.keys(b);
  if (aSubjects.length !== bSubjects.length) return false;
  for (const subjectId of aSubjects) {
    const aComps = a[subjectId];
    const bComps = b[subjectId];
    if (!bComps) return false;
    const aKeys = Object.keys(aComps);
    const bKeys = Object.keys(bComps);
    if (aKeys.length !== bKeys.length) return false;
    for (const key of aKeys) {
      if (String(aComps[key as ComponentKey] ?? '') !== String(bComps[key as ComponentKey] ?? '')) return false;
    }
  }
  return true;
}

function parseTargetInput(raw: string): number | null {
  const trimmed = raw.trim();
  if (trimmed === '' || !/^\d+(\.\d+)?$/.test(trimmed)) return null;
  const value = Number(trimmed);
  if (!Number.isFinite(value) || value < 0 || value > 100) return null;
  return value;
}

function buildHints(
  analysis: TargetAnalysis | null,
): Record<string, Partial<Record<ComponentKey, number>>> | undefined {
  if (!analysis) return undefined;
  const map: Record<string, Partial<Record<ComponentKey, number>>> = {};
  for (const remaining of analysis.remainingComponents) {
    if (remaining.needIfOthersFull > 0) {
      map[remaining.subjectId] = {
        ...(map[remaining.subjectId] ?? {}),
        [remaining.componentKey]: remaining.needIfOthersFull,
      };
    }
  }
  return map;
}

function filenamePart(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function CalculatorClient({ schemeId, branchId, semester }: CalculatorClientProps) {
  const { t, language } = useLanguage();
  const entry = getDatasetEntry(schemeId, branchId, semester);
  const schemeInfo = getSchemeInfo(schemeId);
  const datasetId = `${schemeId}:${branchId}:sem-${semester}`;

  const [dataset, setDataset] = useState<SemesterDataset | null>(null);
  const [loadStatus, setLoadStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loadAttempt, setLoadAttempt] = useState(0);

  const [marks, setMarks] = useState<MarksInput>({});
  const [selections, setSelections] = useState<SelectionInput>({});
  const [hydrated, setHydrated] = useState(false);
  const [thresholds, setThresholds] = useState<Thresholds>({ ...DEFAULT_THRESHOLDS });
  const [targetInput, setTargetInput] = useState(String(DEFAULT_TARGET_PERCENTAGE));
  const [targetPercentage, setTargetPercentage] = useState<number>(DEFAULT_TARGET_PERCENTAGE);
  const [appliedPlan, setAppliedPlan] = useState<AppliedPlan | null>(null);
  const [recalcPending, setRecalcPending] = useState(false);
  const [mode, setMode] = useState<'calculator' | 'target'>('calculator');

  const [resetOpen, setResetOpen] = useState(false);
  const [busy, setBusy] = useState<ExportKind | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [refreshStatus, setRefreshStatus] = useState<'success' | 'error' | null>(null);
  const [lastSaved, setLastSaved] = useState<string | null>(null);
  const reportRef = useRef<HTMLDivElement>(null);

  // -------------------------------------------------------------------------
  // Local storage hydrate + persist (client only)
  // -------------------------------------------------------------------------
  useEffect(() => {
    const stored = loadSemesterState(datasetId);
    const storedMarks = stored?.marks ?? {};
    setMarks(storedMarks);
    setSelections(stored?.selections ?? {});
    const storedPlan = loadPlanBase(datasetId);
    if (storedPlan && marksEqual(storedMarks, storedPlan.appliedMarks)) {
      setAppliedPlan({ baseMarks: storedPlan.baseMarks, target: storedPlan.target });
    } else {
      if (storedPlan) clearPlanBase(datasetId);
      setAppliedPlan(null);
    }
    setRecalcPending(false);
    setLastSaved(stored?.updatedAt ?? null);
    setThresholds(loadThresholds());
    const storedTarget = loadTargetPercentage();
    setTargetInput(String(storedTarget));
    setTargetPercentage(storedTarget);
    setHydrated(true);
  }, [datasetId]);

  useEffect(() => {
    if (!hydrated) return;
    saveSemesterState(datasetId, { marks, selections });
  }, [marks, selections, hydrated, datasetId]);

  useEffect(() => {
    if (!hydrated) return;
    saveThresholds(thresholds);
  }, [thresholds, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    saveTargetPercentage(targetPercentage);
  }, [targetPercentage, hydrated]);

  // -------------------------------------------------------------------------
  // Dataset loading
  // -------------------------------------------------------------------------
  useEffect(() => {
    if (!entry) {
      setDataset(null);
      setLoadStatus('error');
      setLoadError('No verified dataset is published for this route.');
      return;
    }
    let cancelled = false;
    setLoadStatus('loading');
    setLoadError(null);
    loadSemesterDataset(schemeId, branchId, semester)
      .then((data) => {
        if (cancelled) return;
        setDataset(data);
        setLoadStatus('ready');
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        setDataset(null);
        setLoadError(error instanceof Error ? error.message : String(error));
        setLoadStatus('error');
      });
    return () => {
      cancelled = true;
    };
  }, [entry, schemeId, branchId, semester, loadAttempt]);

  // -------------------------------------------------------------------------
  // Evaluation
  // -------------------------------------------------------------------------
  const evaluation = useMemo(
    () =>
      dataset
        ? evaluateSemester(dataset, { marks, selections }, thresholds)
        : null,
    [dataset, marks, selections, thresholds],
  );

  const targetValid = parseTargetInput(targetInput) !== null;
  const targetAnalysis = useMemo(() => {
    if (!dataset || !targetValid) return null;
    return evaluateTarget(dataset, { marks, selections }, targetPercentage, thresholds);
  }, [dataset, marks, selections, targetPercentage, thresholds, targetValid]);

  const hintsBySubject = useMemo(
    () => (mode === 'target' ? buildHints(targetAnalysis) : undefined),
    [mode, targetAnalysis],
  );

  // -------------------------------------------------------------------------
  // Handlers
  // -------------------------------------------------------------------------
  const handleMarkChange = useCallback(
    (subjectId: string, key: ComponentKey, value: string) => {
      setAppliedPlan(null);
      setRecalcPending(false);
      clearPlanBase(datasetId);
      setMarks((prev) => {
        const current = { ...(prev[subjectId] ?? {}) };
        if (value.trim() === '') delete current[key];
        else current[key] = value;
        const next = { ...prev };
        if (Object.keys(current).length === 0) delete next[subjectId];
        else next[subjectId] = current;
        return next;
      });
    },
    [datasetId],
  );

  const handleClearSubject = useCallback(
    (subjectId: string) => {
      setAppliedPlan(null);
      setRecalcPending(false);
      clearPlanBase(datasetId);
      setMarks((prev) => {
        if (!(subjectId in prev)) return prev;
        const next = { ...prev };
        delete next[subjectId];
        return next;
      });
    },
    [datasetId],
  );

  const handleSelect = useCallback(
    (groupId: string, optionId: string) => {
      setAppliedPlan(null);
      setRecalcPending(false);
      clearPlanBase(datasetId);
      setSelections((prev) => ({ ...prev, [groupId]: optionId }));
    },
    [datasetId],
  );

  /**
   * When assumed marks are currently applied and the user picks a different
   * target percentage, first restore the marks they had before applying the
   * plan. The normal target analysis then offers a fresh plan and Save button
   * for the new percentage instead of treating the assumed marks as final.
   */
  const restoreBaseForNewTarget = (nextTarget: number) => {
    if (appliedPlan && nextTarget !== appliedPlan.target) {
      setMarks(appliedPlan.baseMarks);
      setAppliedPlan(null);
      clearPlanBase(datasetId);
      setRecalcPending(true);
    }
  };

  const handleTargetInputChange = (value: string) => {
    setTargetInput(value);
    const parsed = parseTargetInput(value);
    if (parsed !== null) {
      restoreBaseForNewTarget(parsed);
      setTargetPercentage(parsed);
    }
  };

  const handleQuickTarget = (value: number) => {
    restoreBaseForNewTarget(value);
    setTargetInput(String(value));
    setTargetPercentage(value);
  };

  const handleApplyPlan = useCallback(
    (plans: TargetAnalysis['subjectPlans']) => {
      const nextMarks = marksWithPlan(marks, plans);
      setAppliedPlan({ baseMarks: marks, target: targetPercentage });
      setRecalcPending(false);
      savePlanBase(datasetId, { baseMarks: marks, appliedMarks: nextMarks, target: targetPercentage });
      setMarks(nextMarks);
    },
    [marks, targetPercentage, datasetId],
  );

  const handleResetConfirm = () => {
    setAppliedPlan(null);
    setRecalcPending(false);
    setMarks({});
    setSelections({});
    clearPlanBase(datasetId);
    clearSemesterState(datasetId);
    setResetOpen(false);
    setExportError(null);
    setLastSaved(null);
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    setRefreshStatus(null);
    setExportError(null);
    try {
      // 1. Save any pending changes before refreshing.
      saveSemesterState(datasetId, { marks, selections });

      // 2. Reload the current calculator dataset (fresh fetch, bypass cache).
      clearDatasetCache();
      const data = await loadSemesterDataset(schemeId, branchId, semester, {
        noCache: true,
      });
      setDataset(data);
      setLoadStatus('ready');
      setLoadError(null);

      // 3. Restore previously saved marks and elective selections.
      const stored = loadSemesterState(datasetId);
      setMarks(stored?.marks ?? {});
      setSelections(stored?.selections ?? {});
      setLastSaved(stored?.updatedAt ?? null);

      setRefreshStatus('success');
    } catch (error) {
      // Never delete existing data on a refresh failure.
      console.error('Refresh failed', error);
      setRefreshStatus('error');
    } finally {
      setRefreshing(false);
    }
  };

  const handleExport = async (kind: ExportKind) => {
    if (!dataset || !reportRef.current || busy) return;
    setBusy(kind);
    setExportError(null);
    const base = `msbte-${dataset.schemeShortName.toLowerCase()}-${filenamePart(dataset.branchId)}-sem-${dataset.semester}`;
    try {
      if (kind === 'pdf') {
        await exportReportAsPdf(reportRef.current, `${base}-result.pdf`);
      } else {
        await exportReportAsImage(reportRef.current, `${base}-result.png`);
      }
    } catch (error) {
      console.error('Result export failed', error);
      setExportError(t('calc.actions.exportError'));
    } finally {
      setBusy(null);
    }
  };

  const whatsappUrl = useMemo(() => {
    if (!dataset || !evaluation) return '#';
    const bandId = evaluation.classification.bandId;
    const text = t('calc.share.template', {
      scheme: dataset.scheme,
      branch: dataset.branch,
      n: dataset.semester,
      obtained: formatMarks(evaluation.marksObtained),
      max: formatMarks(evaluation.semesterMaximumMarks),
      percentage: formatPercentage(evaluation.percentage, 2),
      band: bandId ? t(BAND_LABEL_KEYS[bandId]) : '—',
      status: t(OVERALL_STATUS_KEYS[evaluation.status]),
    });
    return `https://wa.me/?text=${encodeURIComponent(text)}`;
  }, [dataset, evaluation, t]);

  // -------------------------------------------------------------------------
  // Not-found fallback (route guard; normally handled by notFound())
  // -------------------------------------------------------------------------
  if (!entry) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center sm:px-6">
        <div className="card px-6 py-10">
          <h1 className="text-xl font-extrabold text-slate-900 dark:text-white">{t('calc.notFound.title')}</h1>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">{t('calc.notFound.body')}</p>
          <Link href="/" className="btn-primary mt-5">
            {t('calc.notFound.cta')}
          </Link>
        </div>
      </div>
    );
  }

  const branchName = dataset?.branch ?? entry.branch;
  const schemeName = dataset?.scheme ?? schemeInfo?.name ?? schemeId;
  const semesterNumber = dataset?.semester ?? semester;
  const subjectRowCount = dataset
    ? dataset.subjects.length + dataset.electiveGroups.reduce((sum, g) => sum + g.options.length, 0)
    : entry.subjects;
  const maxMarks = dataset?.totalMaximumMarks ?? entry.totalMaximumMarks;
  const credits = dataset?.totalCredits ?? entry.totalCredits;
  const electiveGroupCount = dataset ? dataset.electiveGroups.length : entry.electiveGroups;

  return (
    <div className="mx-auto max-w-6xl px-4 pb-28 pt-6 sm:px-6 lg:pb-14">
      {/* Breadcrumb-style links */}
      <div className="no-print mb-5 flex flex-wrap items-center justify-between gap-2">
        <Link
          href="/#programmes"
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-1 text-sm font-semibold text-slate-600 transition-colors hover:text-indigo-700 dark:text-slate-300 dark:hover:text-indigo-300"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          {t('calc.backHome')}
        </Link>
        <Link
          href={aggregatePath(schemeId, branchId)}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 shadow-sm transition-colors hover:border-indigo-300 hover:text-indigo-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-indigo-700 dark:hover:text-indigo-300"
        >
          <ListChecks className="h-4 w-4" aria-hidden="true" />
          {t('calc.aggregate')}
        </Link>
      </div>

      {/* Page header */}
      <header className="mb-6">
        <p className="section-eyebrow">{t('calc.eyebrow', { scheme: schemeName, n: semesterNumber })}</p>
        <h1 className="mt-1.5 text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
          {t('calc.title', { branch: branchName, n: semesterNumber })}
        </h1>
        <p className="mt-1.5 text-sm font-medium text-slate-600 dark:text-slate-300">
          {dataset
            ? `${dataset.programmeOfficialName} · ${t('calc.academicYear', { year: dataset.academicYear })}`
            : `${schemeInfo?.fullName ?? schemeName} · ${branchName}`}
        </p>

        <div className="mt-3 flex flex-wrap justify-between items-center gap-2 sm:gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="badge bg-white text-slate-700 ring-1 ring-slate-200 dark:bg-slate-900 dark:text-slate-200 dark:ring-slate-700">
              <BookOpen className="h-3.5 w-3.5 text-indigo-500" aria-hidden="true" />
              {t('calc.meta.subjects', { count: subjectRowCount })}
            </span>
            <span className="badge bg-white text-slate-700 ring-1 ring-slate-200 dark:bg-slate-900 dark:text-slate-200 dark:ring-slate-700">
              {t('calc.meta.marks', { marks: formatMarks(maxMarks) })}
            </span>
            <span className="badge bg-white text-slate-700 ring-1 ring-slate-200 dark:bg-slate-900 dark:text-slate-200 dark:ring-slate-700">
              {t('calc.meta.credits', { credits })}
            </span>
            {electiveGroupCount > 0 ? (
              <span className="badge bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200 dark:bg-indigo-950/50 dark:text-indigo-300 dark:ring-indigo-900">
                {t('calc.meta.optional', { count: electiveGroupCount })}
              </span>
            ) : null}
          </div>
          <button
            type="button"
            onClick={handleRefresh}
            disabled={refreshing || loadStatus === 'loading'}
            aria-label={refreshing ? t('calc.actions.refreshing') : t('calc.actions.refresh')}
            title={refreshing ? t('calc.actions.refreshing') : t('calc.actions.refresh')}
            className={cn(
              'btn btn-secondary flex flex-wrap items-center gap-2 whitespace-nowrap',
              refreshing
                ? 'bg-indigo-600 text-white'
                : 'border-slate-200 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200',
            )}
          >
            <RefreshCw
              className={cn('h-4 w-4', refreshing ? 'animate-spin' : '')}
              aria-hidden="true"
            />
            {refreshing ? t('calc.actions.refreshing') : t('calc.actions.refresh')}
          </button>
        </div>

        {dataset ? (
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs">
            <span className="inline-flex items-start gap-1.5 font-semibold text-emerald-700 dark:text-emerald-400">
              <BadgeCheck className="mt-px h-4 w-4 shrink-0" aria-hidden="true" />
              {t('calc.sourceVerified', {
                date: formatIsoDate(dataset.source.verifiedAt, language),
              })}
            </span>
            <a
              href={dataset.source.portalUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="no-print inline-flex items-center gap-1 font-semibold text-slate-500 underline decoration-slate-300 underline-offset-2 transition-colors hover:text-indigo-700 dark:text-slate-400 dark:hover:text-indigo-300"
            >
              {t('common.officialSource')}
              <ExternalLink className="h-3 w-3" aria-hidden="true" />
            </a>
          </div>
        ) : null}
      </header>

      {refreshStatus ? (
        <div
          className={`rounded-xl border px-4 py-3 text-sm font-semibold leading-relaxed ${
            refreshStatus === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-200'
              : 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-200'
          }`}
        >
          {refreshStatus === 'success' ? (
            <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          ) : (
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          )}
          <span>
            {refreshStatus === 'success'
              ? t('calc.actions.refreshed')
              : t('calc.actions.refreshError')}
          </span>
        </div>
      ) : null}

      {loadStatus === 'loading' ? (
        <div className="card flex flex-col items-center justify-center gap-3 px-6 py-16 text-center">
          <RefreshCw className="h-7 w-7 animate-spin text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
          <p role="status" className="text-sm font-semibold text-slate-600 dark:text-slate-300">
            {t('calc.loading')}
          </p>
        </div>
      ) : loadStatus === 'error' || !dataset || !evaluation ? (
        <div className="card px-5 py-10 text-center" role="alert">
          <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-rose-50 text-rose-600 dark:bg-rose-950/50 dark:text-rose-300">
            <AlertTriangle className="h-6 w-6" aria-hidden="true" />
          </span>
          <h2 className="mt-3 text-lg font-bold text-slate-900 dark:text-white">{t('calc.loadError.title')}</h2>
          {loadError ? (
            <p className="mx-auto mt-1.5 max-w-lg text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              {loadError}
            </p>
          ) : null}
          <button type="button" onClick={() => setLoadAttempt((n) => n + 1)} className="btn-primary mt-5">
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            {t('calc.loadError.retry')}
          </button>
        </div>
      ) : (
        <>
          <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
            <div className="min-w-0 space-y-5">
              {/* Mode switch */}
              <div className="flex flex-wrap items-center gap-3">
                <div
                  role="group"
                  aria-label={t('calc.mode.label')}
                  className="flex w-full gap-1 rounded-2xl border border-slate-200/80 bg-white p-1 shadow-card dark:border-slate-800 dark:bg-slate-900 sm:w-auto"
                >
                  <button
                    type="button"
                    onClick={() => setMode('calculator')}
                    aria-pressed={mode === 'calculator'}
                    className={cn(
                      'inline-flex min-h-[42px] flex-1 items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-bold transition-colors sm:flex-none',
                      mode === 'calculator'
                        ? 'bg-indigo-600 text-white shadow-sm dark:bg-indigo-500'
                        : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800',
                    )}
                  >
                    <CalculatorIcon className="h-4 w-4" aria-hidden="true" />
                    {t('calc.mode.calculator')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode('target')}
                    aria-pressed={mode === 'target'}
                    className={cn(
                      'inline-flex min-h-[42px] flex-1 items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-bold transition-colors sm:flex-none',
                      mode === 'target'
                        ? 'bg-indigo-600 text-white shadow-sm dark:bg-indigo-500'
                        : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800',
                    )}
                  >
                    <Target className="h-4 w-4" aria-hidden="true" />
                    {t('calc.mode.target')}
                  </button>
                </div>
              </div>

              {mode === 'target' ? (
                <TargetPanel
                  dataset={dataset}
                  evaluation={evaluation}
                  analysis={targetAnalysis}
                  targetInput={targetInput}
                  targetValid={targetValid}
                  targetPercentage={targetPercentage}
                  thresholds={thresholds}
                  onTargetInputChange={handleTargetInputChange}
                  onQuickTarget={handleQuickTarget}
                  onApplyPlan={handleApplyPlan}
                  recalcPending={recalcPending}
                />
              ) : null}

              {/* Compulsory subjects */}
              {dataset.subjects.length > 0 ? (
                <section aria-labelledby="compulsory-heading">
                  <div className="mb-2.5 flex items-end justify-between gap-2 px-0.5">
                    <h2
                      id="compulsory-heading"
                      className="text-lg font-extrabold tracking-tight text-slate-900 dark:text-white"
                    >
                      {t('calc.section.compulsory')}
                    </h2>
                    <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                      {t('calc.meta.subjects', { count: dataset.subjects.length })}
                    </span>
                  </div>
                  <div className="space-y-3.5">
                    {dataset.subjects.map((subject, index) => (
                      <SubjectCard
                        key={subject.id}
                        subject={subject}
                        evaluation={evaluation.compulsory[index]}
                        mode={mode}
                        hints={hintsBySubject?.[subject.id]}
                        onMarkChange={handleMarkChange}
                        onClear={handleClearSubject}
                      />
                    ))}
                  </div>
                </section>
              ) : null}

              {/* Elective groups */}
              {dataset.electiveGroups.length > 0 ? (
                <section aria-labelledby="electives-heading">
                  <div className="mb-2.5 px-0.5">
                    <h2
                      id="electives-heading"
                      className="text-lg font-extrabold tracking-tight text-slate-900 dark:text-white"
                    >
                      {t('calc.section.electives')}
                    </h2>
                    <p className="mt-0.5 text-xs font-medium text-slate-500 dark:text-slate-400">
                      {t('calc.section.electiveHint')}
                    </p>
                  </div>
                  <div className="space-y-3.5">
                    {evaluation.electives.map((groupEval, index) => (
                      <ElectiveGroupCard
                        key={groupEval.groupId}
                        evaluation={groupEval}
                        groupNumber={index + 1}
                        mode={mode}
                        marks={marks}
                        hintsBySubject={hintsBySubject}
                        onSelect={handleSelect}
                        onMarkChange={handleMarkChange}
                        onClear={handleClearSubject}
                      />
                    ))}
                  </div>
                </section>
              ) : null}

              {/* Disclaimer */}
              <section className="rounded-2xl border border-slate-200 bg-white/70 p-4 text-xs leading-relaxed text-slate-600 dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-300 sm:p-5">
                <h2 className="flex items-center gap-1.5 text-sm font-bold text-slate-900 dark:text-white">
                  <ShieldCheck className="h-4 w-4 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
                  {t('calc.disclaimer.title')}
                </h2>
                <p className="mt-2">{t('calc.disclaimer.body')}</p>
                {dataset.electiveGroups.length > 0 ? <p className="mt-2">{t('calc.disclaimer.elective')}</p> : null}
              </section>

              {/* Official source */}
              <section className="card px-4 py-4 sm:px-5">
                <h2 className="flex items-center gap-1.5 text-sm font-bold text-slate-900 dark:text-white">
                  <BookOpen className="h-4 w-4 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
                  {t('calc.source.title')}
                </h2>
                <p className="mt-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
                  {dataset.source.documentTitle}
                </p>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{dataset.source.locator}</p>
                <p className="mt-2 text-xs font-medium text-slate-600 dark:text-slate-300">
                  {t('calc.source.reconciled', {
                    marks: formatMarks(dataset.officialTotals.maximumMarks),
                    credits: dataset.officialTotals.credits,
                  })}
                </p>
                {dataset.source.verificationNote ? (
                  <p className="mt-1.5 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                    {dataset.source.verificationNote}
                  </p>
                ) : null}
              </section>
            </div>

            {/* Sticky results column */}
            <aside className="no-print space-y-4 lg:sticky lg:top-24">
              <SummaryCard
                evaluation={evaluation}
                hydrated={hydrated}
                lastSaved={lastSaved}
              />
              <BandsPanel
                thresholds={thresholds}
                activeBandId={evaluation.classification.bandId}
                onChange={setThresholds}
              />
              <ActionsCard
                busy={busy}
                exportError={exportError}
                whatsappUrl={whatsappUrl}
                onExportPdf={() => void handleExport('pdf')}
                onExportImage={() => void handleExport('image')}
                onResetRequest={() => setResetOpen(true)}
              />
            </aside>
          </div>

          {/* Sticky mobile summary */}
          <div className="no-print fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 px-4 pt-2.5 shadow-sticky backdrop-blur-md dark:border-slate-800 dark:bg-slate-950/95 lg:hidden">
            <div className="pb-safe mx-auto flex max-w-6xl items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-extrabold tabular-nums text-slate-900 dark:text-white">
                  {formatMarks(evaluation.marksObtained)} / {formatMarks(evaluation.semesterMaximumMarks)}
                  <span className="ml-1.5 text-indigo-600 dark:text-indigo-300">
                    {formatPercentage(evaluation.percentage, 1)}
                  </span>
                </p>
                <p className="mt-1 flex items-center gap-1.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                  <span className={cn('badge px-2 py-0.5 text-[10px]', OVERALL_STATUS_CLASSES[evaluation.status])}>
                    {t(OVERALL_STATUS_KEYS[evaluation.status])}
                  </span>
                  {evaluation.classification.bandId ? (
                    <span>{t(BAND_LABEL_KEYS[evaluation.classification.bandId])}</span>
                  ) : null}
                </p>
              </div>
              <a
                href="#semester-summary"
                aria-label={t('calc.summary.details')}
                className="btn-primary min-h-[42px] shrink-0 px-4 text-xs"
              >
                {t('calc.summary.stickyCta')}
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            </div>
          </div>

          {/* Off-screen report used for PDF / image export */}
          <ResultReport ref={reportRef} dataset={dataset} evaluation={evaluation} />

          <ResetConfirmDialog
            open={resetOpen}
            onConfirm={handleResetConfirm}
            onCancel={() => setResetOpen(false)}
          />
        </>
      )}
    </div>
  );
}
