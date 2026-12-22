import type { ComponentKey, PassRule } from '@/types/curriculum';
import type { BandId } from '@/lib/result-classification';
import type { TranslationKey } from '@/lib/translations';

type Translate = (key: TranslationKey, vars?: Record<string, string | number>) => string;

/** Localized one-line description of an official pass rule, e.g. "Theory FA-TH + SA-TH ≥ 40". */
export function describeRule(rule: PassRule, t: Translate): string {
  if (rule.type === 'aggregate_min') {
    return t('calc.rule.theory', { components: rule.components.join(' + '), min: rule.min });
  }
  return t('calc.rule.component', { component: rule.components[0], min: rule.min });
}

export const COMPONENT_NAME_KEYS: Record<ComponentKey, TranslationKey> = {
  'FA-TH': 'calc.component.fa-th',
  'SA-TH': 'calc.component.sa-th',
  'FA-PR': 'calc.component.fa-pr',
  'SA-PR': 'calc.component.sa-pr',
  SLA: 'calc.component.sla',
};

export const BAND_LABEL_KEYS: Record<BandId, TranslationKey> = {
  distinction: 'calc.bands.distinction',
  first: 'calc.bands.first',
  second: 'calc.bands.second',
  pass: 'calc.bands.pass',
  fail: 'calc.bands.fail',
};

export const OVERALL_STATUS_KEYS = {
  incomplete: 'calc.summary.status.incomplete',
  pass: 'calc.summary.status.pass',
  fail: 'calc.summary.status.fail',
} as const;

export const BAND_BADGE_CLASSES: Record<BandId, string> = {
  distinction: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
  first: 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300',
  second: 'bg-sky-50 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300',
  pass: 'bg-amber-50 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300',
  fail: 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300',
};

export const OVERALL_STATUS_CLASSES: Record<'incomplete' | 'pass' | 'fail', string> = {
  incomplete: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200',
  pass: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
  fail: 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300',
};
