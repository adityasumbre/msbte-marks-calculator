/**
 * Configurable, indicative performance bands and result classification.
 *
 * IMPORTANT: The bands in `config/result-rules.json` (Distinction >= 75%,
 * First >= 60%, Second >= 50%, Pass >= 40%, Fail < 40% by default) are an
 * indicative, configurable display only. They are NOT the official MSBTE
 * result classification. Subject pass/fail is decided strictly by the
 * official pass rules stored in each verified dataset.
 */
import rawRules from '../../config/result-rules.json';

export type BandId = 'distinction' | 'first' | 'second' | 'pass' | 'fail';
export type NamedBandId = Exclude<BandId, 'fail'>;

export interface Thresholds {
  distinction: number;
  first: number;
  second: number;
  pass: number;
}

export interface ResultBand {
  id: BandId;
  label: string;
  minPercentage: number;
  description: string;
}

export interface ResultRulesConfig {
  version: string;
  status: string;
  title: string;
  disclaimer: string;
  passRulePolicy: {
    requiresAllSelectedSubjectsPassed: boolean;
    basis: string;
    note: string;
  };
  bandEvaluation: string;
  defaultBands: Thresholds;
  bands: ResultBand[];
  ui: {
    editableThresholds: NamedBandId[];
    minPercentage: number;
    maxPercentage: number;
  };
}

export const RESULT_RULES = rawRules as unknown as ResultRulesConfig;

export const DEFAULT_THRESHOLDS: Thresholds = Object.freeze({ ...RESULT_RULES.defaultBands });

export const BAND_ORDER: readonly NamedBandId[] = ['distinction', 'first', 'second', 'pass'];

export type ThresholdErrorCode = 'non-numeric' | 'range' | 'order';

export interface ThresholdValidation {
  valid: boolean;
  error?: ThresholdErrorCode;
}

const EPS = 1e-9;

/** Validate configurable thresholds: 0 <= pass < second < first < distinction <= 100. */
export function validateThresholds(thresholds: Thresholds): ThresholdValidation {
  const values = BAND_ORDER.map((k) => thresholds[k]);
  if (values.some((v) => typeof v !== 'number' || !Number.isFinite(v))) {
    return { valid: false, error: 'non-numeric' };
  }
  const [distinction, first, second, pass] = values;
  if (values.some((v) => v < 0 || v > 100) || distinction > 100) {
    return { valid: false, error: 'range' };
  }
  if (!(pass < second && second < first && first < distinction)) {
    return { valid: false, error: 'order' };
  }
  return { valid: true };
}

export function isValidThresholds(thresholds: unknown): thresholds is Thresholds {
  if (typeof thresholds !== 'object' || thresholds === null) return false;
  const t = thresholds as Record<string, unknown>;
  return validateThresholds({
    distinction: t.distinction as number,
    first: t.first as number,
    second: t.second as number,
    pass: t.pass as number,
  }).valid;
}

/** Returns valid thresholds unchanged, or the default thresholds when invalid. */
export function resolveThresholds(thresholds?: Partial<Thresholds> | null): Thresholds {
  const candidate: Thresholds = {
    distinction: thresholds?.distinction ?? DEFAULT_THRESHOLDS.distinction,
    first: thresholds?.first ?? DEFAULT_THRESHOLDS.first,
    second: thresholds?.second ?? DEFAULT_THRESHOLDS.second,
    pass: thresholds?.pass ?? DEFAULT_THRESHOLDS.pass,
  };
  return validateThresholds(candidate).valid ? candidate : { ...DEFAULT_THRESHOLDS };
}

export function thresholdsEqual(a: Thresholds, b: Thresholds): boolean {
  return BAND_ORDER.every((k) => a[k] === b[k]);
}

/** Bands ordered from highest to lowest, including the fail band (min 0). */
export function getBands(thresholds: Thresholds = DEFAULT_THRESHOLDS): ResultBand[] {
  const t = resolveThresholds(thresholds);
  return RESULT_RULES.bands
    .map((band) => {
      if (band.id === 'fail') return { ...band, minPercentage: 0 };
      return { ...band, minPercentage: t[band.id as NamedBandId] };
    })
    .sort((a, b) => b.minPercentage - a.minPercentage || (a.id === 'fail' ? 1 : b.id === 'fail' ? -1 : 0));
}

/**
 * Return the highest band whose minimum is <= percentage.
 * Minimum thresholds are inclusive (e.g. 75.00% is Distinction by default).
 */
export function classifyPercentage(percentage: number, thresholds: Thresholds = DEFAULT_THRESHOLDS): BandId {
  const t = resolveThresholds(thresholds);
  if (!Number.isFinite(percentage) || percentage < 0) return 'fail';
  if (percentage + EPS >= t.distinction) return 'distinction';
  if (percentage + EPS >= t.first) return 'first';
  if (percentage + EPS >= t.second) return 'second';
  if (percentage + EPS >= t.pass) return 'pass';
  return 'fail';
}

export type ClassificationReason =
  | 'incomplete'
  | 'subject-fail'
  | 'passed'
  | 'below-configured-pass-band';

export interface ResultClassification {
  /** Indicative band id; null while the result is incomplete. */
  bandId: BandId | null;
  /** Pass/fail based on official subject pass rules; incomplete when inputs are missing. */
  status: 'pass' | 'fail' | 'incomplete';
  reason: ClassificationReason;
  /** True only when every selected subject satisfies its official pass rules. */
  passed: boolean;
  /** True when at least one selected subject is definitely failed. */
  anySubjectFailed: boolean;
}

/**
 * Combine subject-level official pass outcomes with the indicative percentage band.
 *
 * - Incomplete until every selected subject is fully entered.
 * - Any failed subject makes the overall indicative band "fail" regardless of percentage.
 * - Otherwise the percentage picks the highest inclusive minimum band.
 */
export function classifyResult(
  percentage: number,
  allSubjectsPassed: boolean,
  complete: boolean,
  thresholds: Thresholds = DEFAULT_THRESHOLDS,
  anySubjectFailed = false,
): ResultClassification {
  const t = resolveThresholds(thresholds);
  if (!complete) {
    return {
      bandId: null,
      status: 'incomplete',
      reason: 'incomplete',
      passed: false,
      anySubjectFailed,
    };
  }
  if (!allSubjectsPassed) {
    return {
      bandId: 'fail',
      status: 'fail',
      reason: 'subject-fail',
      passed: false,
      anySubjectFailed: true,
    };
  }
  const bandId = classifyPercentage(percentage, t);
  return {
    bandId,
    status: 'pass',
    reason: bandId === 'fail' ? 'below-configured-pass-band' : 'passed',
    passed: true,
    anySubjectFailed: false,
  };
}
