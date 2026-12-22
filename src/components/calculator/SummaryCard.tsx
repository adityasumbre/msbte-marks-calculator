'use client';

import { AlertTriangle, CheckCircle2, HardDriveDownload, Info, XCircle } from 'lucide-react';
import { useLanguage } from '@/components/Providers';
import type { SemesterEvaluation } from '@/lib/calculator';
import { formatMarks, formatPercentage } from '@/lib/format';
import { cn } from '@/lib/cn';
import {
  BAND_BADGE_CLASSES,
  BAND_LABEL_KEYS,
  OVERALL_STATUS_CLASSES,
  OVERALL_STATUS_KEYS,
} from './labels';

export interface SummaryCardProps {
  evaluation: SemesterEvaluation;
  hydrated: boolean;
  lastSaved?: string | null;
}

export function SummaryCard({ evaluation, hydrated, lastSaved }: SummaryCardProps) {
  const { t } = useLanguage();
  const { classification, thresholds } = evaluation;
  const bandId = classification.bandId;
  const progressPct =
    evaluation.totalComponents > 0 ? (evaluation.validComponents / evaluation.totalComponents) * 100 : 0;

  const notes: Array<{ tone: 'emerald' | 'rose' | 'amber' | 'slate'; text: string }> = [];

  if (!evaluation.allElectivesSelected) {
    notes.push({ tone: 'amber', text: t('calc.summary.electiveMissing') });
  }
  if (!evaluation.hasAnyInput && evaluation.allElectivesSelected) {
    notes.push({ tone: 'slate', text: t('calc.summary.enterMarks') });
  }
  if (evaluation.invalidComponents > 0) {
    notes.push({ tone: 'rose', text: t('calc.summary.invalidNote', { count: evaluation.invalidComponents }) });
  }
  if (evaluation.complete) {
    notes.push({ tone: 'emerald', text: t('calc.summary.resultComplete') });
    if (evaluation.allSubjectsPassed) {
      notes.push({ tone: 'emerald', text: t('calc.summary.allPassed') });
      if (classification.reason === 'below-configured-pass-band') {
        notes.push({ tone: 'amber', text: t('calc.summary.belowConfigured') });
      }
    } else {
      notes.push({ tone: 'rose', text: t('calc.summary.someFailed', { count: evaluation.subjectsFailed }) });
    }
  } else if (evaluation.hasAnyInput && evaluation.allElectivesSelected) {
    notes.push({ tone: 'slate', text: t('calc.summary.resultProvisional') });
    notes.push({ tone: 'slate', text: t('calc.summary.incompleteNote') });
  }

  const noteClasses: Record<typeof notes[number]['tone'], string> = {
    emerald:
      'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-200',
    rose: 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-200',
    amber:
      'border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200',
    slate: 'border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-950/40 dark:text-slate-300',
  };

  const noteIcons: Record<typeof notes[number]['tone'], typeof Info> = {
    emerald: CheckCircle2,
    rose: XCircle,
    amber: AlertTriangle,
    slate: Info,
  };

  return (
    <section id="semester-summary" aria-labelledby="summary-title" className="card scroll-mt-24 overflow-hidden">
      <div className="border-b border-slate-100 px-4 py-4 dark:border-slate-800 sm:px-5">
        <div className="flex items-center justify-between gap-3">
          <h2 id="summary-title" className="text-base font-bold text-slate-900 dark:text-white">
            {t('calc.summary.title')}
          </h2>
          <span className={cn('badge whitespace-nowrap', OVERALL_STATUS_CLASSES[evaluation.status])}>
            {t(OVERALL_STATUS_KEYS[evaluation.status])}
          </span>
        </div>

        <div className="mt-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-400 dark:text-slate-500">
            {t('calc.summary.obtained')}
          </p>
          <p className="mt-1 flex items-baseline gap-1.5" aria-live="polite">
            <span className="text-3xl font-extrabold tracking-tight tabular-nums text-slate-900 dark:text-white">
              {formatMarks(evaluation.marksObtained)}
            </span>
            <span className="text-base font-semibold tabular-nums text-slate-400 dark:text-slate-500">
              / {formatMarks(evaluation.semesterMaximumMarks)}
            </span>
          </p>
        </div>

        <dl className="mt-4 grid grid-cols-2 gap-2.5">
          <div className="rounded-xl bg-slate-50 px-3 py-2.5 dark:bg-slate-950/40">
            <dt className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              {t('calc.summary.percentage')}
            </dt>
            <dd className="mt-0.5 text-lg font-extrabold tabular-nums text-slate-900 dark:text-white">
              {formatPercentage(evaluation.percentage, 2)}
            </dd>
          </div>
          <div className="rounded-xl bg-slate-50 px-3 py-2.5 dark:bg-slate-950/40">
            <dt className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              {t('calc.summary.band')}
            </dt>
            <dd className="mt-1">
              {bandId ? (
                <span className={cn('badge whitespace-nowrap', BAND_BADGE_CLASSES[bandId])}>
                  {t(BAND_LABEL_KEYS[bandId])}
                </span>
              ) : (
                <span className="text-lg font-extrabold text-slate-300 dark:text-slate-600">—</span>
              )}
            </dd>
          </div>
        </dl>

        <div className="mt-4">
          <div className="flex items-center justify-between gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>{t('calc.summary.progress', { filled: evaluation.validComponents, total: evaluation.totalComponents })}</span>
            <span className="tabular-nums">{Math.round(progressPct)}%</span>
          </div>
          <div
            className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={evaluation.totalComponents}
            aria-valuenow={evaluation.validComponents}
            aria-label={t('calc.summary.progress', {
              filled: evaluation.validComponents,
              total: evaluation.totalComponents,
            })}
          >
            <div
              className={cn(
                'h-full rounded-full transition-[width] duration-300',
                evaluation.complete
                  ? evaluation.allSubjectsPassed
                    ? 'bg-emerald-500'
                    : 'bg-rose-500'
                  : 'bg-indigo-500',
              )}
              style={{ width: `${Math.min(100, Math.max(0, progressPct))}%` }}
            />
          </div>
        </div>

        <dl className="mt-4 grid grid-cols-4 gap-2 text-center sm:grid-cols-4">
          <div className="rounded-xl border border-slate-100 px-2 py-2 dark:border-slate-800">
            <dt className="text-[10px] font-semibold leading-tight text-slate-500 dark:text-slate-400">
              {t('calc.summary.passedCount')}
            </dt>
            <dd className="mt-0.5 text-lg font-extrabold tabular-nums text-emerald-600 dark:text-emerald-400">
              {evaluation.subjectsPassed}
            </dd>
          </div>
          <div className="rounded-xl border border-slate-100 px-2 py-2 dark:border-slate-800">
            <dt className="text-[10px] font-semibold leading-tight text-slate-500 dark:text-slate-400">
              {t('calc.summary.failedCount')}
            </dt>
            <dd className="mt-0.5 text-lg font-extrabold tabular-nums text-rose-600 dark:text-rose-400">
              {evaluation.subjectsFailed}
            </dd>
          </div>
          <div className="rounded-xl border border-slate-100 px-2 py-2 dark:border-slate-800">
            <dt className="text-[10px] font-semibold leading-tight text-slate-500 dark:text-slate-400">
              {t('calc.summary.inProgressCount')}
            </dt>
            <dd className="mt-0.5 text-lg font-extrabold tabular-nums text-indigo-600 dark:text-indigo-400">
              {evaluation.subjectsInProgress}
            </dd>
          </div>
          <div className="rounded-xl border border-slate-100 px-2 py-2 dark:border-slate-800">
            <dt className="text-[10px] font-semibold leading-tight text-slate-500 dark:text-slate-400">
              {t('calc.summary.notStartedCount')}
            </dt>
            <dd className="mt-0.5 text-lg font-extrabold tabular-nums text-slate-500 dark:text-slate-400">
              {evaluation.subjectsNotStarted}
            </dd>
          </div>
        </dl>
      </div>

      <div className="space-y-2 px-4 py-4 dark:bg-slate-950/20 sm:px-5">
        {notes.map((note) => {
          const Icon = noteIcons[note.tone];
          return (
            <p
              key={note.text}
              className={cn('flex items-start gap-2 rounded-xl border px-3 py-2 text-xs font-medium leading-relaxed', noteClasses[note.tone])}
            >
              <Icon className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{note.text}</span>
            </p>
          );
        })}

        <p className="pt-1 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
          {t('calc.summary.bandNote')} ({t('calc.bands.pass')} ≥ {thresholds.pass}%, {t('calc.bands.second')} ≥{' '}
          {thresholds.second}%, {t('calc.bands.first')} ≥ {thresholds.first}%, {t('calc.bands.distinction')} ≥{' '}
          {thresholds.distinction}%)
        </p>

        {hydrated ? (
          <p className="flex items-center gap-1.5 pt-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
            <HardDriveDownload className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t('calc.summary.saved')}</span>
            {lastSaved ? (
              <span className="ml-2 text-slate-500 dark:text-slate-400">
                {t('calc.summary.lastSaved')}:{' '}
                <span className="font-semibold text-slate-700 dark:text-slate-300">
                  {new Date(lastSaved).toLocaleString(undefined, {
                    day: 'numeric',
                    month: 'short',
                    year: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
              </span>
            ) : null}
          </p>
        ) : null}
      </div>
    </section>
  );
}
