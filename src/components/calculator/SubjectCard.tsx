'use client';

import { AlertCircle, CheckCircle2, Clock3, Info, Target, Trash2, XCircle } from 'lucide-react';
import { useLanguage } from '@/components/Providers';
import type { ComponentKey, Subject } from '@/types/curriculum';
import type { RuleEvaluation, RuleStatus, SubjectEvaluation } from '@/lib/calculator';
import { formatMarks, formatPercentage } from '@/lib/format';
import { cn } from '@/lib/cn';
import type { TranslationKey } from '@/lib/translations';
import { COMPONENT_NAME_KEYS, describeRule } from './labels';

export interface SubjectCardProps {
  subject: Subject;
  evaluation: SubjectEvaluation;
  mode: 'calculator' | 'target';
  /** Per-component target hints (only positive values are shown). */
  hints?: Partial<Record<ComponentKey, number>>;
  /** Shown above the subject title on the chosen elective option. */
  selectedLabel?: string;
  onMarkChange: (subjectId: string, key: ComponentKey, value: string) => void;
  onClear: (subjectId: string) => void;
}

function statusInfo(evaluation: SubjectEvaluation): { key: TranslationKey; className: string } {
  if (evaluation.status === 'pass') {
    return {
      key: 'calc.status.pass',
      className: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
    };
  }
  if (evaluation.status === 'fail') {
    return {
      key: evaluation.complete ? 'calc.status.fail' : 'calc.status.cannotPass',
      className: 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300',
    };
  }
  if (evaluation.status === 'in-progress') {
    return {
      key: 'calc.status.inProgress',
      className: 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300',
    };
  }
  return {
    key: 'calc.status.notStarted',
    className: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
  };
}

function ruleStatusDisplay(
  rule: RuleEvaluation,
  mode: 'calculator' | 'target',
  t: ReturnType<typeof useLanguage>['t'],
): { text: string; tone: string; Icon: typeof CheckCircle2 } {
  const label = describeRule(rule.rule, t);
  if (mode === 'target') {
    switch (rule.status as RuleStatus) {
      case 'satisfied':
        return {
          text: t('calc.target.perRuleSatisfied', { label, current: rule.current, min: rule.min }),
          tone: 'text-emerald-700 dark:text-emerald-300',
          Icon: CheckCircle2,
        };
      case 'need-more':
        return {
          text: t('calc.target.perRuleNeed', { label, shortfall: rule.shortfall, remaining: rule.remainingMax }),
          tone: 'text-amber-700 dark:text-amber-300',
          Icon: Clock3,
        };
      case 'failed':
        return {
          text: t('calc.target.perRuleFailed', { label, current: rule.current, min: rule.min }),
          tone: 'text-rose-700 dark:text-rose-300',
          Icon: XCircle,
        };
      default:
        return {
          text: t('calc.target.perRuleImpossible', { label, shortfall: rule.shortfall, remaining: rule.remainingMax }),
          tone: 'text-rose-700 dark:text-rose-300',
          Icon: XCircle,
        };
    }
  }
  switch (rule.status as RuleStatus) {
    case 'satisfied':
      return { text: t('calc.rule.satisfied'), tone: 'text-emerald-700 dark:text-emerald-300', Icon: CheckCircle2 };
    case 'need-more':
      return {
        text: t('calc.rule.needMore', { n: rule.shortfall }),
        tone: 'text-amber-700 dark:text-amber-300',
        Icon: Clock3,
      };
    case 'failed':
      return { text: t('calc.rule.failed'), tone: 'text-rose-700 dark:text-rose-300', Icon: XCircle };
    default:
      return { text: t('calc.rule.impossible'), tone: 'text-rose-700 dark:text-rose-300', Icon: XCircle };
  }
}

export function SubjectCard({
  subject,
  evaluation,
  mode,
  hints,
  selectedLabel,
  onMarkChange,
  onClear,
}: SubjectCardProps) {
  const { t } = useLanguage();
  const status = statusInfo(evaluation);
  const titleId = `subject-title-${subject.id}`;

  const lowComponentNotes: string[] = [];
  for (const comp of evaluation.components) {
    if (comp.value !== null && comp.min !== null && comp.value < comp.min) {
      if (comp.key === 'FA-PR') lowComponentNotes.push(t('calc.note.faPrDetained'));
      if (comp.key === 'SLA') lowComponentNotes.push(t('calc.note.slaRepeat'));
    }
  }

  return (
    <article
      className={cn(
        'card overflow-hidden',
        selectedLabel && 'border-indigo-200 ring-1 ring-indigo-200/70 dark:border-indigo-800/70 dark:ring-indigo-800/40',
      )}
      aria-labelledby={titleId}
    >
      <div className="p-4 sm:p-5">
        {selectedLabel ? (
          <p className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-indigo-600 px-2.5 py-1 text-[11px] font-bold text-white dark:bg-indigo-500">
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
            {selectedLabel}
          </p>
        ) : null}

        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-start gap-3">
            <span className="inline-flex h-10 min-w-[3.25rem] shrink-0 items-center justify-center rounded-xl bg-indigo-50 px-2 text-xs font-extrabold text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
              {subject.abbr}
            </span>
            <div className="min-w-0">
              <h3 id={titleId} className="text-[15px] font-bold leading-snug text-slate-900 dark:text-white">
                {subject.title}
              </h3>
              <p className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs font-medium text-slate-500 dark:text-slate-400">
                <span>{t('calc.subject.code', { code: subject.code })}</span>
                <span aria-hidden="true">·</span>
                <span>{t('calc.subject.credits', { credits: subject.credits })}</span>
                <span aria-hidden="true">·</span>
                <span>{subject.type}</span>
              </p>
            </div>
          </div>
          <div className="flex shrink-0 flex-col items-end gap-1.5">
            <span className={cn('badge whitespace-nowrap', status.className)}>{t(status.key)}</span>
            <button
              type="button"
              onClick={() => onClear(subject.id)}
              disabled={!evaluation.hasAnyInput}
              aria-label={`${t('calc.subject.clear')} — ${subject.abbr}`}
              title={t('calc.subject.clear')}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600 disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:bg-transparent disabled:hover:text-slate-400 dark:hover:bg-rose-950/40 dark:hover:text-rose-300"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-x-3 gap-y-4 sm:grid-cols-3 xl:grid-cols-5">
          {evaluation.components.map((comp) => {
            const inputId = `mark-${subject.id}-${comp.key}`;
            const errorId = `${inputId}-error`;
            const hintId = `${inputId}-hint`;
            const hint = mode === 'target' && !comp.valid ? hints?.[comp.key] : undefined;
            const showHint = typeof hint === 'number' && hint > 0;
            const errorText =
              comp.error === 'out-of-range'
                ? t('calc.input.error.outOfRange', { max: comp.max })
                : comp.error === 'invalid-format'
                  ? t('calc.input.error.invalidFormat')
                  : null;
            const describedBy = [errorText ? errorId : null, showHint ? hintId : null].filter(Boolean).join(' ') || undefined;
            return (
              <div key={comp.key} className="min-w-0">
                <div className="flex items-baseline justify-between gap-1">
                  <label htmlFor={inputId} className="text-xs font-extrabold tracking-wide text-slate-800 dark:text-slate-100">
                    {comp.key}
                  </label>
                  <span className="whitespace-nowrap text-[10px] font-medium tabular-nums text-slate-400 dark:text-slate-500">
                    {t('calc.input.max', { max: comp.max })}
                    {comp.min !== null ? ` · ${t('calc.input.min', { min: comp.min })}` : ''}
                  </span>
                </div>
                <label htmlFor={inputId} className="mt-0.5 block text-[10px] leading-tight text-slate-500 dark:text-slate-400">
                  {t(COMPONENT_NAME_KEYS[comp.key])}
                </label>
                <input
                  id={inputId}
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  autoComplete="off"
                  spellCheck={false}
                  maxLength={6}
                  value={comp.raw}
                  onChange={(event) => onMarkChange(subject.id, comp.key, event.target.value)}
                  aria-label={t('calc.input.label', {
                    subject: `${subject.abbr} ${subject.title}`,
                    component: comp.key,
                    max: comp.max,
                  })}
                  aria-invalid={comp.error ? true : undefined}
                  aria-describedby={describedBy}
                  placeholder="—"
                  className={cn(
                    'field mt-1.5 px-2 text-center text-[15px]',
                    comp.error && 'field-error',
                  )}
                />
                {errorText ? (
                  <p id={errorId} role="alert" className="mt-1 flex items-start gap-1 text-[10px] font-semibold leading-tight text-rose-600 dark:text-rose-400">
                    <AlertCircle className="mt-px h-3 w-3 shrink-0" aria-hidden="true" />
                    {errorText}
                  </p>
                ) : null}
                {showHint ? (
                  <p id={hintId} className="mt-1 flex items-start gap-1 text-[10px] font-semibold leading-tight text-indigo-600 dark:text-indigo-400">
                    <Target className="mt-px h-3 w-3 shrink-0" aria-hidden="true" />
                    {t('calc.target.componentHint', { need: hint as number })}
                  </p>
                ) : null}
              </div>
            );
          })}
        </div>

        {lowComponentNotes.length > 0 ? (
          <div className="mt-4 space-y-1.5">
            {[...new Set(lowComponentNotes)].map((note) => (
              <p
                key={note}
                className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium leading-relaxed text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200"
              >
                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{note}</span>
              </p>
            ))}
          </div>
        ) : null}

        <div className="mt-4 rounded-xl bg-slate-50 px-3.5 py-3 dark:bg-slate-950/40">
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
            <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
              {t('calc.subject.total')}:{' '}
              <span className="tabular-nums text-slate-900 dark:text-white">
                {t('calc.subject.score', {
                  obtained: formatMarks(evaluation.marksObtained),
                  max: formatMarks(evaluation.totalMaximumMarks),
                })}
              </span>
              {evaluation.percentage !== null ? (
                <span className="ml-1.5 text-xs font-bold tabular-nums text-indigo-600 dark:text-indigo-300">
                  ({formatPercentage(evaluation.percentage, 1)})
                </span>
              ) : null}
            </p>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {t('calc.subject.progress', { filled: evaluation.enteredComponents, total: evaluation.totalComponents })}
            </p>
          </div>
          {evaluation.invalidComponents > 0 ? (
            <p className="mt-1 text-xs font-semibold text-rose-600 dark:text-rose-400">
              {t('calc.subject.invalid', { count: evaluation.invalidComponents })}
            </p>
          ) : null}
        </div>

        <div className="mt-4">
          <h4 className="text-[11px] font-bold uppercase tracking-[0.12em] text-slate-400 dark:text-slate-500">
            {t('calc.subject.passRules')}
          </h4>
          <ul className="mt-2 space-y-1.5">
            {evaluation.rules.map((rule) => {
              const display = ruleStatusDisplay(rule, mode, t);
              return (
                <li key={rule.rule.id} className={cn('flex items-start gap-2 text-xs leading-relaxed', display.tone)}>
                  <display.Icon className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{display.text}</span>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </article>
  );
}
