'use client';

import { useState, type FormEvent } from 'react';
import { AlertCircle, Check, RotateCcw, SlidersHorizontal } from 'lucide-react';
import { useLanguage } from '@/components/Providers';
import {
  BAND_ORDER,
  DEFAULT_THRESHOLDS,
  getBands,
  validateThresholds,
  type BandId,
  type NamedBandId,
  type ThresholdErrorCode,
  type Thresholds,
} from '@/lib/result-classification';
import { cn } from '@/lib/cn';
import type { TranslationKey } from '@/lib/translations';
import { BAND_BADGE_CLASSES, BAND_LABEL_KEYS } from './labels';

export interface BandsPanelProps {
  thresholds: Thresholds;
  activeBandId: BandId | null;
  onChange: (next: Thresholds) => void;
}

type Draft = Record<NamedBandId, string>;

const ERROR_KEYS: Record<ThresholdErrorCode, TranslationKey> = {
  'non-numeric': 'calc.bands.error.numeric',
  range: 'calc.bands.error.range',
  order: 'calc.bands.error.order',
};

function draftFromThresholds(thresholds: Thresholds): Draft {
  return {
    distinction: String(thresholds.distinction),
    first: String(thresholds.first),
    second: String(thresholds.second),
    pass: String(thresholds.pass),
  };
}

function parseDraft(draft: Draft): { thresholds: Thresholds | null; error: ThresholdErrorCode | null } {
  const parsed = {} as Thresholds;
  for (const key of BAND_ORDER) {
    const raw = draft[key].trim();
    if (raw === '' || !/^\d+(\.\d+)?$/.test(raw)) {
      return { thresholds: null, error: 'non-numeric' };
    }
    const value = Number(raw);
    if (!Number.isFinite(value)) return { thresholds: null, error: 'non-numeric' };
    parsed[key] = value;
  }
  const result = validateThresholds(parsed);
  if (!result.valid) return { thresholds: null, error: result.error ?? 'order' };
  return { thresholds: parsed, error: null };
}

export function BandsPanel({ thresholds, activeBandId, onChange }: BandsPanelProps) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<Draft>(() => draftFromThresholds(thresholds));
  const [error, setError] = useState<ThresholdErrorCode | null>(null);

  const bands = getBands(thresholds);

  const openEditor = () => {
    setDraft(draftFromThresholds(thresholds));
    setError(null);
    setOpen(true);
  };

  const updateDraft = (key: NamedBandId, value: string) => {
    const next = { ...draft, [key]: value };
    setDraft(next);
    setError(parseDraft(next).error);
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const parsed = parseDraft(draft);
    if (!parsed.thresholds) {
      setError(parsed.error);
      return;
    }
    onChange(parsed.thresholds);
    setError(null);
    setOpen(false);
  };

  const resetDefaults = () => {
    setDraft(draftFromThresholds(DEFAULT_THRESHOLDS));
    setError(null);
    onChange({ ...DEFAULT_THRESHOLDS });
  };

  return (
    <section aria-labelledby="bands-title" className="card overflow-hidden">
      <div className="flex items-center justify-between gap-2 px-4 py-3.5 dark:bg-slate-950/20 sm:px-5">
        <h2 id="bands-title" className="text-sm font-bold text-slate-900 dark:text-white">
          {t('calc.bands.title')}
        </h2>
        <button
          type="button"
          onClick={() => (open ? setOpen(false) : openEditor())}
          aria-expanded={open}
          aria-controls="bands-editor"
          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-bold text-indigo-700 transition-colors hover:bg-indigo-50 dark:text-indigo-300 dark:hover:bg-indigo-950/50"
        >
          {open ? (
            <Check className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          {open ? t('calc.bands.done') : t('calc.bands.adjust')}
        </button>
      </div>

      <ul className="space-y-1.5 px-4 pb-4 sm:px-5">
        {bands.map((band) => {
          const active = activeBandId === band.id;
          const rangeText =
            band.id === 'fail'
              ? `< ${thresholds.pass}%`
              : `≥ ${band.minPercentage}%`;
          return (
            <li
              key={band.id}
              aria-current={active ? 'true' : undefined}
              className={cn(
                'flex items-center justify-between gap-2 rounded-xl border px-3 py-2 transition-colors',
                active
                  ? 'border-indigo-300 bg-indigo-50/70 dark:border-indigo-700 dark:bg-indigo-950/40'
                  : 'border-transparent bg-slate-50/70 dark:bg-slate-950/30',
              )}
            >
              <span className="flex items-center gap-2">
                <span
                  aria-hidden="true"
                  className={cn(
                    'h-2 w-2 rounded-full',
                    active ? 'bg-indigo-600 dark:bg-indigo-400' : 'bg-slate-300 dark:bg-slate-700',
                  )}
                />
                <span className={cn('badge', BAND_BADGE_CLASSES[band.id])}>{t(BAND_LABEL_KEYS[band.id])}</span>
              </span>
              <span
                className={cn(
                  'text-xs font-bold tabular-nums',
                  active ? 'text-indigo-700 dark:text-indigo-300' : 'text-slate-500 dark:text-slate-400',
                )}
              >
                {rangeText}
              </span>
            </li>
          );
        })}
        <li className="px-1 pt-1 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
          {t('calc.bands.yourBands')}
        </li>
      </ul>

      {open ? (
        <form
          id="bands-editor"
          onSubmit={handleSubmit}
          noValidate
          className="border-t border-slate-100 px-4 py-4 dark:border-slate-800 sm:px-5"
        >
          <h3 className="text-xs font-bold text-slate-900 dark:text-white">{t('calc.bands.formTitle')}</h3>
          <p className="mt-1 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
            {t('calc.bands.formHint')}
          </p>

          <div className="mt-3 grid grid-cols-2 gap-2.5">
            {BAND_ORDER.map((key) => {
              const inputId = `band-input-${key}`;
              const label = t(BAND_LABEL_KEYS[key]);
              return (
                <div key={key}>
                  <label
                    htmlFor={inputId}
                    className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300"
                  >
                    {t('calc.bands.minLabel', { label })}
                  </label>
                  <input
                    id={inputId}
                    type="text"
                    inputMode="decimal"
                    autoComplete="off"
                    spellCheck={false}
                    maxLength={5}
                    value={draft[key]}
                    onChange={(event) => updateDraft(key, event.target.value)}
                    aria-invalid={error ? true : undefined}
                    aria-describedby={error ? 'bands-error' : undefined}
                    className={cn(
                      'field mt-1 h-10 px-2.5 text-center text-sm',
                      error && 'field-error',
                    )}
                  />
                </div>
              );
            })}
          </div>

          {error ? (
            <p
              id="bands-error"
              role="alert"
              className="mt-2.5 flex items-start gap-1.5 text-xs font-semibold leading-relaxed text-rose-600 dark:text-rose-400"
            >
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              {t(ERROR_KEYS[error])}
            </p>
          ) : null}

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button type="submit" disabled={error !== null} className="btn-primary min-h-[40px] flex-1 px-3 text-xs">
              {t('calc.bands.apply')}
            </button>
            <button
              type="button"
              onClick={resetDefaults}
              className="btn-secondary min-h-[40px] px-3 text-xs"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              {t('calc.bands.resetDefaults')}
            </button>
          </div>
        </form>
      ) : null}
    </section>
  );
}
