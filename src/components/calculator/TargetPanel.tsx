'use client';

import { AlertTriangle, CheckCircle2, Clock3, Info, Lock, RefreshCw, Target, XCircle } from 'lucide-react';
import { useLanguage } from '@/components/Providers';
import type { SemesterDataset } from '@/types/curriculum';
import type { SemesterEvaluation, TargetAnalysis } from '@/lib/calculator';
import {
  BAND_ORDER,
  classifyPercentage,
  type Thresholds,
} from '@/lib/result-classification';
import { clamp, formatMarks, formatPercentage } from '@/lib/format';
import { cn } from '@/lib/cn';
import { BAND_BADGE_CLASSES, BAND_LABEL_KEYS } from './labels';

export interface TargetPanelProps {
  dataset: SemesterDataset;
  evaluation: SemesterEvaluation;
  analysis: TargetAnalysis | null;
  targetInput: string;
  targetValid: boolean;
  targetPercentage: number | null;
  thresholds: Thresholds;
  onTargetInputChange: (value: string) => void;
  onQuickTarget: (value: number) => void;
  onApplyPlan?: (plans: TargetAnalysis['subjectPlans']) => void;
  /** True after a target change restored the marks from before the last saved plan. */
  recalcPending?: boolean;
}

export function TargetPanel({
  dataset,
  evaluation,
  analysis,
  targetInput,
  targetValid,
  targetPercentage,
  thresholds,
  onTargetInputChange,
  onQuickTarget,
  onApplyPlan,
  recalcPending = false,
}: TargetPanelProps) {
  const { t } = useLanguage();

  const quickTargets = BAND_ORDER.map((key) => ({
    key,
    value: thresholds[key],
    label: t(BAND_LABEL_KEYS[key]),
  }));

  const targetBand =
    targetValid && targetPercentage !== null ? classifyPercentage(targetPercentage, thresholds) : null;

  // Templates for `impossible`, `bestCase` and `finishedBelow` already include "%".
  const bestPctText = analysis ? analysis.bestAchievablePercentage.toFixed(2) : '0.00';

  const avgNeededText =
    analysis && analysis.requiredRemainingAverage !== null
      ? formatPercentage(analysis.requiredRemainingAverage, 1)
      : '—';

  const hasRemaining = analysis ? analysis.remainingComponents.length > 0 : false;
  const sliderValue = Math.round(clamp(targetPercentage ?? 60, 0, 100));

  const statTiles: Array<{ label: string; value: string }> = analysis
    ? [
        { label: t('calc.target.current'), value: formatPercentage(evaluation.percentage, 2) },
        { label: t('calc.target.remainingLabel'), value: formatMarks(analysis.remainingMarks) },
        {
          label: t('calc.target.targetMarksLabel'),
          value: `${formatMarks(analysis.targetMarks)} / ${formatMarks(analysis.fullMaximumMarks)}`,
        },
        { label: t('calc.target.needLabel'), value: formatMarks(analysis.marksNeeded) },
        ...(hasRemaining
          ? [
              { label: t('calc.target.avgNeededLabel'), value: avgNeededText },
              { label: t('calc.target.projectedLabel'), value: formatPercentage(analysis.projectedPercentage, 2) },
            ]
          : []),
      ]
    : [];

  // The balanced plan lists only the selected elective subject(s). Semesters
  // without elective groups keep the full subject list so the plan stays usable.
  const selectedElectiveIds = new Set(
    evaluation.electives
      .map((group) => group.selectedOptionId)
      .filter((id): id is string => Boolean(id)),
  );
  const planSubjects = analysis
    ? analysis.subjectPlans.filter(
        (plan) =>
          plan.components.length > 0 &&
          (dataset.electiveGroups.length === 0 || selectedElectiveIds.has(plan.subjectId)),
      )
    : [];

  const passNote = !analysis
    ? null
    : analysis.alreadyReached && analysis.mandatoryPassMarks > 0
      ? {
          tone: 'amber' as const,
          text: t('calc.target.planPassAfterReached', { passMarks: formatMarks(analysis.mandatoryPassMarks) }),
        }
      : analysis.passNeedsMoreThanTarget
        ? {
            tone: 'amber' as const,
            text: t('calc.target.planPassExceeds', {
              passMarks: formatMarks(analysis.mandatoryPassMarks),
              needed: formatMarks(analysis.marksNeeded),
              target: analysis.targetPercentage,
            }),
          }
        : analysis.mandatoryPassMarks > 0
          ? {
              tone: 'info' as const,
              text: t('calc.target.planPassCovered', { passMarks: formatMarks(analysis.mandatoryPassMarks) }),
            }
          : null;

  return (
    <section aria-labelledby="target-title" className="card overflow-hidden">
      <div className="border-b border-slate-100 bg-gradient-to-br from-indigo-50/80 to-white px-4 py-4 dark:border-slate-800 dark:from-indigo-950/40 dark:to-slate-900 sm:px-5">
        <div className="flex items-start gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-indigo-600 text-white shadow-sm dark:bg-indigo-500">
            <Target className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <h2 id="target-title" className="text-base font-bold text-slate-900 dark:text-white">
              {t('calc.target.title')}
            </h2>
            <p className="mt-0.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              {t('calc.target.desc')}
            </p>
            {analysis ? (
              <p className="mt-1 text-[11px] font-medium tabular-nums text-slate-500 dark:text-slate-400">
                {t('calc.target.progress', {
                  obtained: formatMarks(evaluation.marksObtained),
                  max: formatMarks(evaluation.semesterMaximumMarks),
                  percentage: analysis.currentPercentage.toFixed(2),
                  remaining: formatMarks(analysis.remainingMarks),
                })}
              </p>
            ) : null}
          </div>
        </div>

        <div className="mt-4">
          <label htmlFor="target-input" className="block text-xs font-bold text-slate-700 dark:text-slate-200">
            {t('calc.target.label')}
          </label>
          <div className="mt-1.5 flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative w-28 shrink-0">
              <input
                id="target-input"
                type="text"
                inputMode="decimal"
                autoComplete="off"
                spellCheck={false}
                maxLength={5}
                value={targetInput}
                onChange={(event) => onTargetInputChange(event.target.value)}
                aria-invalid={!targetValid ? true : undefined}
                aria-describedby={!targetValid ? 'target-error' : undefined}
                className={cn('field pr-8 text-center', !targetValid && 'field-error')}
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm font-bold text-slate-400 dark:text-slate-500"
              >
                %
              </span>
            </div>
            <input
              id="target-slider"
              type="range"
              min={0}
              max={100}
              step={1}
              value={sliderValue}
              onChange={(event) => onQuickTarget(Number(event.target.value))}
              aria-label={t('calc.target.sliderLabel')}
              aria-valuetext={`${sliderValue}%`}
              className="w-full flex-1 cursor-pointer accent-indigo-600 dark:accent-indigo-400"
            />
          </div>
          {!targetValid ? (
            <p
              id="target-error"
              role="alert"
              className="mt-1.5 flex items-center gap-1.5 text-xs font-semibold text-rose-600 dark:text-rose-400"
            >
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              {t('calc.target.enterValid')}
            </p>
          ) : null}

          <div className="mt-3">
            <p className="text-[11px] font-bold uppercase tracking-wide text-slate-400 dark:text-slate-500">
              {t('calc.target.quickLabel')}
            </p>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {quickTargets.map((quick) => {
                const active = targetValid && targetPercentage === quick.value;
                return (
                  <button
                    key={quick.key}
                    type="button"
                    onClick={() => onQuickTarget(quick.value)}
                    aria-pressed={active}
                    className={cn(
                      'inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition-colors',
                      active
                        ? 'border-indigo-500 bg-indigo-600 text-white dark:border-indigo-400 dark:bg-indigo-500'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-indigo-300 hover:bg-indigo-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-indigo-700 dark:hover:bg-indigo-950/40',
                    )}
                  >
                    {quick.value}%
                    <span className={cn('font-medium', active ? 'text-indigo-100' : 'text-slate-400 dark:text-slate-500')}>
                      {quick.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      <div className="space-y-3 px-4 py-4 sm:px-5">
        {dataset.electiveGroups.length === 0 ? (
          <p className="flex items-start gap-2 text-xs text-slate-500 dark:text-slate-400">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            {t('calc.target.noElectiveNeeded')}
          </p>
        ) : null}

        {!targetValid ? null : !evaluation.allElectivesSelected || !analysis ? (
          <p className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs font-semibold leading-relaxed text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200">
            <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{t('calc.target.locked')}</span>
          </p>
        ) : (
          <>
            {recalcPending &&
            analysis.achievable &&
            hasRemaining &&
            planSubjects.length > 0 &&
            analysis.plannedMarks > 0 ? (
              <p
                role="status"
                className="flex items-start gap-2 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-2.5 text-xs font-semibold leading-relaxed text-indigo-900 dark:border-indigo-900/60 dark:bg-indigo-950/40 dark:text-indigo-100"
              >
                <RefreshCw className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{t('calc.target.recalcNotice', { target: analysis.targetPercentage })}</span>
              </p>
            ) : null}

            {analysis.alreadyReached ? (
              <p className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-xs font-semibold leading-relaxed text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-200">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  {t('calc.target.already', {
                    obtained: formatMarks(analysis.marksObtained),
                    target: analysis.targetPercentage,
                    targetMarks: formatMarks(analysis.targetMarks),
                  })}
                </span>
              </p>
            ) : !hasRemaining ? (
              <p className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs font-semibold leading-relaxed text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  {t('calc.target.finishedBelow', {
                    percentage: analysis.currentPercentage.toFixed(2),
                    obtained: formatMarks(analysis.marksObtained),
                    max: formatMarks(analysis.fullMaximumMarks),
                    target: analysis.targetPercentage,
                  })}
                </span>
              </p>
            ) : !analysis.achievable ? (
              <p className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs font-semibold leading-relaxed text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-200">
                <XCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  {t('calc.target.impossible', {
                    maxMarks: formatMarks(analysis.maxAchievableMarks),
                    percentage: bestPctText,
                  })}
                </span>
              </p>
            ) : (
              <p
                role="status"
                className="flex items-start gap-2 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-2.5 text-xs font-semibold leading-relaxed text-indigo-900 dark:border-indigo-900/60 dark:bg-indigo-950/40 dark:text-indigo-100"
              >
                <Clock3 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  {t('calc.target.needMore', {
                    needed: formatMarks(analysis.marksNeeded),
                    remaining: formatMarks(analysis.remainingMarks),
                    target: analysis.targetPercentage,
                    targetMarks: formatMarks(analysis.targetMarks),
                    max: formatMarks(analysis.fullMaximumMarks),
                    avg:
                      analysis.requiredRemainingAverage !== null
                        ? analysis.requiredRemainingAverage.toFixed(1)
                        : '—',
                  })}
                </span>
              </p>
            )}

            <dl
              className={cn(
                'grid grid-cols-2 gap-2.5',
                statTiles.length > 4 ? 'sm:grid-cols-3' : 'sm:grid-cols-4',
              )}
            >
              {statTiles.map((tile) => (
                <div key={tile.label} className="rounded-xl bg-slate-50 px-3 py-2.5 dark:bg-slate-950/40">
                  <dt className="text-[10px] font-semibold leading-tight text-slate-500 dark:text-slate-400">
                    {tile.label}
                  </dt>
                  <dd className="mt-1 text-sm font-extrabold tabular-nums text-slate-900 dark:text-white">
                    {tile.value}
                  </dd>
                </div>
              ))}
            </dl>

            <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
              {t('calc.target.remainingExplainer')}
            </p>
            {hasRemaining ? (
              <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                {t('calc.target.bestCase', {
                  maxMarks: formatMarks(analysis.maxAchievableMarks),
                  max: formatMarks(analysis.fullMaximumMarks),
                  percentage: bestPctText,
                })}
              </p>
            ) : null}

            {passNote ? (
              <p
                className={cn(
                  'flex items-start gap-2 rounded-xl border px-3 py-2.5 text-xs font-semibold leading-relaxed',
                  passNote.tone === 'amber'
                    ? 'border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200'
                    : 'border-slate-200 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-950/40 dark:text-slate-300',
                )}
              >
                {passNote.tone === 'amber' ? (
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                ) : (
                  <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-indigo-500 dark:text-indigo-400" aria-hidden="true" />
                )}
                <span>{passNote.text}</span>
              </p>
            ) : null}

            {targetBand ? (
              <p className="flex flex-wrap items-center gap-1.5 text-[11px] font-medium text-slate-600 dark:text-slate-300">
                <Info className="h-3.5 w-3.5 shrink-0 text-indigo-500 dark:text-indigo-400" aria-hidden="true" />
                <span>
                  {t('calc.target.bandTarget', {
                    target: analysis.targetPercentage,
                    band: t(BAND_LABEL_KEYS[targetBand]),
                  })}
                </span>
                <span className={cn('badge', BAND_BADGE_CLASSES[targetBand])}>{t(BAND_LABEL_KEYS[targetBand])}</span>
              </p>
            ) : null}

            {hasRemaining && planSubjects.length > 0 && analysis.plannedMarks > 0 ? (
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-700 dark:bg-slate-950/30">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                      {t('calc.target.planHeading')}
                    </h3>
                    <p className="mt-0.5 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                      {t('calc.target.planDesc')}
                    </p>
                    {dataset.electiveGroups.length > 0 ? (
                      <p className="mt-1.5 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                        {t('calc.target.planElectiveOnly')}
                      </p>
                    ) : null}
                  </div>
                  <span className="badge shrink-0 bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
                    {formatPercentage(analysis.projectedPercentage, 2)}
                  </span>
                </div>

                {!analysis.achievable ? (
                  <p className="mt-2 flex items-start gap-1.5 text-[11px] font-medium leading-relaxed text-rose-700 dark:text-rose-300">
                    <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>{t('calc.target.planMaxNote')}</span>
                  </p>
                ) : null}

                <p className="mt-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
                  {t('calc.target.planProjected', {
                    marks: formatMarks(analysis.projectedMarks),
                    max: formatMarks(analysis.fullMaximumMarks),
                    percentage: analysis.projectedPercentage.toFixed(2),
                    count: analysis.remainingComponents.length,
                  })}
                </p>

                <ul className="mt-2.5 space-y-2">
                  {planSubjects.map((plan) => (
                    <li
                      key={plan.subjectId}
                      className="rounded-lg border border-slate-200 bg-white px-3 py-2 dark:border-slate-700 dark:bg-slate-900/70"
                    >
                      <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
                        <p className="text-xs font-bold text-slate-900 dark:text-white">
                          <span className="mr-1.5 inline-flex items-center rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-extrabold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                            {plan.abbr}
                          </span>
                          {plan.title}
                        </p>
                        <span className="text-[11px] font-semibold tabular-nums text-slate-500 dark:text-slate-400">
                          {t('calc.target.planSubjectProjected', {
                            marks: formatMarks(plan.projectedMarks),
                            max: formatMarks(plan.totalMaximumMarks),
                            percentage: plan.projectedPercentage.toFixed(1),
                          })}
                        </span>
                      </div>
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {plan.components.map((comp) => (
                          <span
                            key={comp.componentKey}
                            title={comp.componentLabel}
                            className="inline-flex items-baseline gap-1 rounded-md border border-indigo-100 bg-indigo-50/70 px-2 py-1 text-[11px] font-semibold text-indigo-900 dark:border-indigo-900/60 dark:bg-indigo-950/40 dark:text-indigo-100"
                          >
                            <span className="text-[10px] font-extrabold uppercase tracking-wide text-indigo-600 dark:text-indigo-300">
                              {comp.componentKey}
                            </span>
                            <span className="tabular-nums">
                              {formatMarks(comp.suggested)} / {formatMarks(comp.max)}
                            </span>
                          </span>
                        ))}
                      </div>
                    </li>
                  ))}
                </ul>

                <p className="mt-2 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                  {t('calc.target.planNote')}
                </p>

                {onApplyPlan ? (
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/80 pt-2.5 dark:border-slate-700/80">
                    <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                      {recalcPending
                        ? t('calc.target.recalcPlanHint', { target: analysis.targetPercentage })
                        : t('calc.target.applyPlanHint')}
                    </p>
                    <button
                      type="button"
                      onClick={() => onApplyPlan(analysis.subjectPlans)}
                      className="btn-primary min-h-[36px] shrink-0 px-3.5 py-1.5 text-xs"
                    >
                      {recalcPending ? (
                        <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      {t(recalcPending ? 'calc.target.recalcPlan' : 'calc.target.applyPlan')}
                    </button>
                  </div>
                ) : null}
              </div>
            ) : null}

          </>
        )}
      </div>
    </section>
  );
}
