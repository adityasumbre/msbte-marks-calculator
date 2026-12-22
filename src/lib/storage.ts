/**
 * localStorage persistence for marks, elective selections and preferences.
 * Every access is SSR-safe and silently degrades when storage is unavailable
 * (private browsing, disabled storage, quota errors). Nothing leaves the device.
 */
import type { CalculatorInput, MarksInput, SelectionInput } from './calculator';
import {
  DEFAULT_THRESHOLDS,
  isValidThresholds,
  resolveThresholds,
  type Thresholds,
} from './result-classification';

export const STORAGE_PREFIX = 'msbte-mc:v1';
export const SEMESTER_STATE_VERSION = 1;

export type ThemePreference = 'light' | 'dark' | 'system';
export type LanguageCode = 'en' | 'mr';

export interface StoredSemesterState {
  version: number;
  marks: MarksInput;
  selections: SelectionInput;
  updatedAt: string;
}

function getStorage(): Storage | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function readRaw(key: string): string | null {
  const storage = getStorage();
  if (!storage) return null;
  try {
    return storage.getItem(key);
  } catch {
    return null;
  }
}

function writeRaw(key: string, value: string): boolean {
  const storage = getStorage();
  if (!storage) return false;
  try {
    storage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

function removeRaw(key: string): void {
  const storage = getStorage();
  if (!storage) return;
  try {
    storage.removeItem(key);
  } catch {
    // ignore
  }
}

function readJson(key: string): unknown {
  const raw = readRaw(key);
  if (raw === null) return null;
  try {
    return JSON.parse(raw) as unknown;
  } catch {
    return null;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

// ---------------------------------------------------------------------------
// Semester marks + elective selections
// ---------------------------------------------------------------------------
export function semesterStateKey(datasetId: string): string {
  return `${STORAGE_PREFIX}:semester:${datasetId}`;
}

function sanitizeMarksInput(value: unknown): MarksInput {
  const clean: MarksInput = {};
  if (!isRecord(value)) return clean;
  for (const [subjectId, components] of Object.entries(value)) {
    if (!isRecord(components)) continue;
    const cleanComponents: Record<string, string> = {};
    for (const [key, raw] of Object.entries(components)) {
      if (typeof raw === 'string' && raw.trim() !== '') cleanComponents[key] = raw.trim();
      else if (typeof raw === 'number' && Number.isFinite(raw)) cleanComponents[key] = String(raw);
    }
    if (Object.keys(cleanComponents).length > 0) clean[subjectId] = cleanComponents;
  }
  return clean;
}

function sanitizeSelections(value: unknown): SelectionInput {
  const clean: SelectionInput = {};
  if (!isRecord(value)) return clean;
  for (const [groupId, optionId] of Object.entries(value)) {
    if (typeof optionId === 'string' && optionId.length > 0) clean[groupId] = optionId;
  }
  return clean;
}

/** Load saved marks + selections for one semester dataset. Returns null when nothing valid is stored. */
export function loadSemesterState(datasetId: string): StoredSemesterState | null {
  const parsed = readJson(semesterStateKey(datasetId));
  if (!isRecord(parsed)) return null;
  if (parsed.marks === undefined && parsed.selections === undefined) return null;
  return {
    version: typeof parsed.version === 'number' ? parsed.version : SEMESTER_STATE_VERSION,
    marks: sanitizeMarksInput(parsed.marks),
    selections: sanitizeSelections(parsed.selections),
    updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : '',
  };
}

/** Load just the calculator input for a dataset (used by both calculator and aggregate pages). */
export function loadSemesterInput(datasetId: string): CalculatorInput | null {
  const state = loadSemesterState(datasetId);
  if (!state) return null;
  return { marks: state.marks, selections: state.selections };
}

export function saveSemesterState(datasetId: string, input: CalculatorInput): boolean {
  const state: StoredSemesterState = {
    version: SEMESTER_STATE_VERSION,
    marks: sanitizeMarksInput(input.marks),
    selections: sanitizeSelections(input.selections),
    updatedAt: new Date().toISOString(),
  };
  return writeRaw(semesterStateKey(datasetId), JSON.stringify(state));
}

export function clearSemesterState(datasetId: string): void {
  removeRaw(semesterStateKey(datasetId));
}

// ---------------------------------------------------------------------------
// Balanced-plan base (lets a new target percentage generate a fresh plan by
// restoring the marks the user had before "Save assumed marks" was clicked)
// ---------------------------------------------------------------------------
export interface StoredPlanBase {
  version: number;
  baseMarks: MarksInput;
  appliedMarks: MarksInput;
  target: number;
}

export function planBaseKey(datasetId: string): string {
  return `${STORAGE_PREFIX}:plan-base:${datasetId}`;
}

export function loadPlanBase(datasetId: string): StoredPlanBase | null {
  const parsed = readJson(planBaseKey(datasetId));
  if (!isRecord(parsed)) return null;
  if (typeof parsed.target !== 'number' || !Number.isFinite(parsed.target) || parsed.target < 0 || parsed.target > 100) {
    return null;
  }
  return {
    version: typeof parsed.version === 'number' ? parsed.version : SEMESTER_STATE_VERSION,
    baseMarks: sanitizeMarksInput(parsed.baseMarks),
    appliedMarks: sanitizeMarksInput(parsed.appliedMarks),
    target: parsed.target,
  };
}

export function savePlanBase(
  datasetId: string,
  plan: { baseMarks: MarksInput; appliedMarks: MarksInput; target: number },
): boolean {
  if (!Number.isFinite(plan.target) || plan.target < 0 || plan.target > 100) return false;
  const stored: StoredPlanBase = {
    version: SEMESTER_STATE_VERSION,
    baseMarks: sanitizeMarksInput(plan.baseMarks),
    appliedMarks: sanitizeMarksInput(plan.appliedMarks),
    target: plan.target,
  };
  return writeRaw(planBaseKey(datasetId), JSON.stringify(stored));
}

export function clearPlanBase(datasetId: string): void {
  removeRaw(planBaseKey(datasetId));
}

// ---------------------------------------------------------------------------
// Preferences
// ---------------------------------------------------------------------------
const THEME_KEY = `${STORAGE_PREFIX}:theme`;
const LANGUAGE_KEY = `${STORAGE_PREFIX}:language`;
const THRESHOLDS_KEY = `${STORAGE_PREFIX}:thresholds`;
const TARGET_KEY = `${STORAGE_PREFIX}:target`;

export function loadTheme(): ThemePreference {
  const raw = readRaw(THEME_KEY);
  return raw === 'light' || raw === 'dark' || raw === 'system' ? raw : 'light';
}

export function saveTheme(theme: ThemePreference): void {
  writeRaw(THEME_KEY, theme);
}

export function loadLanguage(): LanguageCode {
  return readRaw(LANGUAGE_KEY) === 'mr' ? 'mr' : 'en';
}

export function saveLanguage(language: LanguageCode): void {
  writeRaw(LANGUAGE_KEY, language);
}

export function loadThresholds(): Thresholds {
  const parsed = readJson(THRESHOLDS_KEY);
  return isValidThresholds(parsed) ? resolveThresholds(parsed) : { ...DEFAULT_THRESHOLDS };
}

export function saveThresholds(thresholds: Thresholds): boolean {
  const resolved = resolveThresholds(thresholds);
  return writeRaw(THRESHOLDS_KEY, JSON.stringify(resolved));
}

export function clearThresholds(): void {
  removeRaw(THRESHOLDS_KEY);
}

export const DEFAULT_TARGET_PERCENTAGE = 75;

export function loadTargetPercentage(): number {
  const raw = readRaw(TARGET_KEY);
  if (raw === null) return DEFAULT_TARGET_PERCENTAGE;
  const parsed = Number(raw);
  return Number.isFinite(parsed) && parsed >= 0 && parsed <= 100 ? parsed : DEFAULT_TARGET_PERCENTAGE;
}

export function saveTargetPercentage(target: number): void {
  if (Number.isFinite(target) && target >= 0 && target <= 100) writeRaw(TARGET_KEY, String(target));
}

// ---------------------------------------------------------------------------
// Aggregate cache of every stored semester (for diagnostics/tests)
// ---------------------------------------------------------------------------
export function listStoredSemesterKeys(): string[] {
  const storage = getStorage();
  if (!storage) return [];
  const prefix = `${STORAGE_PREFIX}:semester:`;
  const keys: string[] = [];
  try {
    for (let i = 0; i < storage.length; i += 1) {
      const key = storage.key(i);
      if (key && key.startsWith(prefix)) keys.push(key);
    }
  } catch {
    return [];
  }
  return keys.sort();
}
