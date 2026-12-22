import type { Language } from './translations';

export function formatNumber(value: number, maxFractionDigits = 2): string {
  if (!Number.isFinite(value)) return '—';
  return new Intl.NumberFormat('en-IN', { maximumFractionDigits: maxFractionDigits }).format(value);
}

/** Format an integer or decimal mark value without unnecessary trailing zeros. */
export function formatMarks(value: number): string {
  if (!Number.isFinite(value)) return '—';
  return Number.isInteger(value) ? formatNumber(value) : formatNumber(value, 2);
}

/** Format a percentage with 2 decimals; returns an em dash for null. */
export function formatPercentage(value: number | null | undefined, digits = 2): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  return `${value.toFixed(digits)}%`;
}

/** Format an ISO date (YYYY-MM-DD) for display; deterministic across server/client. */
export function formatIsoDate(iso: string | undefined | null, language: Language = 'en'): string {
  if (!iso) return '—';
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!match) return iso;
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  try {
    return new Intl.DateTimeFormat(language === 'mr' ? 'mr-IN' : 'en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      timeZone: 'UTC',
    }).format(date);
  } catch {
    return iso;
  }
}

/** Today's date as YYYY-MM-DD in the local timezone. */
export function todayIso(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Clamp a number into [min, max]. */
export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
