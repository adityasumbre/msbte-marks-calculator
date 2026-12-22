'use client';

import { AlertCircle, CheckCircle2, Info } from 'lucide-react';
import { useLanguage } from '@/components/Providers';
import type { ComponentKey, ElectiveGroup } from '@/types/curriculum';
import type { ElectiveGroupEvaluation, MarksInput } from '@/lib/calculator';
import { formatMarks } from '@/lib/format';
import { cn } from '@/lib/cn';
import { SubjectCard } from './SubjectCard';

export interface ElectiveGroupCardProps {
  evaluation: ElectiveGroupEvaluation;
  /** 1-based position of the group within the semester (used for fallback labels). */
  groupNumber: number;
  mode: 'calculator' | 'target';
  marks: MarksInput;
  hintsBySubject?: Record<string, Partial<Record<ComponentKey, number>>>;
  onSelect: (groupId: string, optionId: string) => void;
  onMarkChange: (subjectId: string, key: ComponentKey, value: string) => void;
  onClear: (subjectId: string) => void;
}

function countEntered(group: ElectiveGroup, optionId: string, marks: MarksInput): { entered: number; total: number } {
  const option = group.options.find((o) => o.id === optionId);
  if (!option) return { entered: 0, total: 0 };
  const subjectMarks = marks[optionId] ?? {};
  const entered = option.components.filter((c) => {
    const raw = subjectMarks[c.key];
    return raw !== undefined && raw !== null && String(raw).trim() !== '';
  }).length;
  return { entered, total: option.components.length };
}

export function ElectiveGroupCard({
  evaluation,
  groupNumber,
  mode,
  marks,
  hintsBySubject,
  onSelect,
  onMarkChange,
  onClear,
}: ElectiveGroupCardProps) {
  const { t } = useLanguage();
  const { group } = evaluation;
  const titleId = `elective-title-${group.id}`;
  const selectedOption = group.options.find((o) => o.id === evaluation.selectedOptionId) ?? null;
  const groupLabel = evaluation.label || t('calc.elective.groupFallback', { n: groupNumber });

  return (
    <section
      aria-labelledby={titleId}
      className={cn(
        'rounded-2xl border p-3 sm:p-4',
        evaluation.missing
          ? 'border-amber-200 bg-amber-50/60 dark:border-amber-900/60 dark:bg-amber-950/20'
          : 'border-indigo-100 bg-indigo-50/50 dark:border-indigo-900/50 dark:bg-indigo-950/20',
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2 px-1 pb-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 id={titleId} className="text-base font-bold text-slate-900 dark:text-white">
              {groupLabel}
            </h3>
            <span className="badge bg-indigo-600/10 text-indigo-700 dark:bg-indigo-400/15 dark:text-indigo-300">
              {t('calc.elective.badge', { count: group.options.length })}
            </span>
          </div>
          {group.officialLabel ? (
            <p className="mt-1 text-xs font-medium text-slate-500 dark:text-slate-400">
              {t('calc.elective.officialLabel', { label: group.officialLabel })}
            </p>
          ) : null}
          <p className="mt-1 flex items-start gap-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-indigo-500 dark:text-indigo-400" aria-hidden="true" />
            <span>
              {t('calc.elective.selectHint')} {t('calc.elective.marksKept')}
            </span>
          </p>
        </div>
      </div>

      <div role="radiogroup" aria-labelledby={titleId} className="grid gap-2">
        {group.options.map((option, index) => {
          const selected = option.id === evaluation.selectedOptionId;
          const inputId = `elective-${group.id}-${option.id}`;
          const progress = countEntered(group, option.id, marks);
          return (
            <label key={option.id} htmlFor={inputId} className="block cursor-pointer">
              <input
                id={inputId}
                type="radio"
                name={`elective-${group.id}`}
                value={option.id}
                checked={selected}
                onChange={() => onSelect(group.id, option.id)}
                className="peer sr-only"
              />
              <span
                className={cn(
                  'flex items-start gap-3 rounded-xl border bg-white p-3 transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-indigo-500 peer-focus-visible:ring-offset-2 dark:peer-focus-visible:ring-offset-slate-950',
                  selected
                    ? 'border-indigo-500 ring-1 ring-indigo-500/40 dark:border-indigo-400 dark:bg-indigo-950/40'
                    : 'border-slate-200 hover:border-indigo-300 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:hover:border-indigo-700 dark:hover:bg-slate-800/70',
                )}
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    'mt-1 grid h-[18px] w-[18px] shrink-0 place-items-center rounded-full border-2 transition-colors',
                    selected
                      ? 'border-indigo-600 bg-indigo-600 dark:border-indigo-400 dark:bg-indigo-400'
                      : 'border-slate-300 bg-white dark:border-slate-600 dark:bg-slate-950',
                  )}
                >
                  {selected ? <span className="h-1.5 w-1.5 rounded-full bg-white dark:bg-slate-950" /> : null}
                </span>

                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="inline-flex h-6 items-center rounded-lg bg-slate-100 px-2 text-[11px] font-extrabold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                      {option.abbr}
                    </span>
                    <span className="text-[13px] font-bold leading-snug text-slate-900 dark:text-white">
                      {option.title}
                    </span>
                  </span>
                  <span className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    <span>{t('calc.subject.code', { code: option.code })}</span>
                    <span aria-hidden="true">·</span>
                    <span>{t('calc.subject.credits', { credits: option.credits })}</span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {formatMarks(option.totalMaximumMarks)} {t('calc.report.maxMarks')}
                    </span>
                  </span>
                </span>

                <span className="flex shrink-0 flex-col items-end gap-1">
                  {selected ? (
                    <span className="badge bg-indigo-600 text-white dark:bg-indigo-500">
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      {t('calc.elective.selected')}
                    </span>
                  ) : (
                    <span className="badge bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                      {t('calc.elective.optionBadge', { n: index + 1 })}
                    </span>
                  )}
                  {progress.entered > 0 ? (
                    <span className="inline-flex items-center gap-1 whitespace-nowrap text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden="true" />
                      {t('calc.elective.enteredHint')} · {progress.entered}/{progress.total}
                    </span>
                  ) : null}
                </span>
              </span>
            </label>
          );
        })}
      </div>

      {evaluation.missing ? (
        <p
          role="status"
          className="mt-3 flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2.5 text-xs font-semibold leading-relaxed text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{t('calc.elective.missing')}</span>
        </p>
      ) : null}

      {selectedOption && evaluation.selectedEvaluation ? (
        <div className="mt-3">
          <SubjectCard
            subject={selectedOption}
            evaluation={evaluation.selectedEvaluation}
            mode={mode}
            hints={hintsBySubject?.[selectedOption.id]}
            selectedLabel={`${t('calc.elective.selected')} · ${t('calc.elective.optionBadge', {
              n: group.options.findIndex((o) => o.id === selectedOption.id) + 1,
            })}`}
            onMarkChange={onMarkChange}
            onClear={onClear}
          />
        </div>
      ) : null}
    </section>
  );
}
