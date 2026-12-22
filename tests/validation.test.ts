import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { summarizeIssues, validateSemesterDataset } from '@/lib/validation';
import {
  clearPlanBase,
  clearSemesterState,
  clearThresholds,
  DEFAULT_TARGET_PERCENTAGE,
  loadLanguage,
  loadPlanBase,
  loadSemesterInput,
  loadSemesterState,
  loadTargetPercentage,
  loadTheme,
  loadThresholds,
  planBaseKey,
  saveLanguage,
  savePlanBase,
  saveSemesterState,
  saveTargetPercentage,
  saveTheme,
  saveThresholds,
  semesterStateKey,
  STORAGE_PREFIX,
  type ThemePreference,
} from '@/lib/storage';
import {
  DEFAULT_THRESHOLDS,
  isValidThresholds,
  RESULT_RULES,
  resolveThresholds,
} from '@/lib/result-classification';
import { dictionaries, translate } from '@/lib/translations';
import { clearDatasetCache, getDatasetEntry, loadSemesterDataset } from '@/lib/data-loader';
import type { Inventory, SemesterDataset, SourceRegistry } from '@/types/curriculum';

const ROOT = process.cwd();
const require = createRequire(import.meta.url);
const Ajv2020 = require('ajv/dist/2020') as new (options?: Record<string, unknown>) => {
  compile: (schema: object) => ((data: unknown) => boolean) & { errors?: Array<{ instancePath?: string; message?: string }> | null };
};

const schema = JSON.parse(readFileSync(path.join(ROOT, 'schemas', 'semester.schema.json'), 'utf8')) as object;
const ajv = new Ajv2020({ allErrors: true, strict: false });
const validateSchema = ajv.compile(schema);

const inventory = JSON.parse(readFileSync(path.join(ROOT, 'src', 'data', 'inventory.json'), 'utf8')) as Inventory;
const registry = JSON.parse(readFileSync(path.join(ROOT, 'research', 'source-registry.json'), 'utf8')) as SourceRegistry;
const researchInventory = JSON.parse(
  readFileSync(path.join(ROOT, 'research', 'msbte-program-inventory.json'), 'utf8'),
) as Inventory;

function readDataset(relativeFile: string): SemesterDataset {
  return JSON.parse(readFileSync(path.join(ROOT, 'public', relativeFile), 'utf8')) as SemesterDataset;
}

function listDatasetFiles(): string[] {
  const files: string[] = [];
  const dataRoot = path.join(ROOT, 'public', 'data');
  for (const scheme of readdirSync(dataRoot)) {
    const schemeDir = path.join(dataRoot, scheme);
    if (!statSync(schemeDir).isDirectory()) continue;
    for (const branch of readdirSync(schemeDir)) {
      const branchDir = path.join(schemeDir, branch);
      if (!statSync(branchDir).isDirectory()) continue;
      for (const file of readdirSync(branchDir)) {
        if (/^sem-\d+\.json$/.test(file)) files.push(`data/${scheme}/${branch}/${file}`);
      }
    }
  }
  return files.sort();
}

const DATASET_FILES = listDatasetFiles();

function clone<T>(value: T): T {
  return structuredClone(value);
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('published datasets', () => {
  it('publishes exactly the indexed datasets as files, and only K/F schemes', () => {
    const indexed = inventory.meta.datasets.map((d) => d.path).sort();
    expect(indexed).toEqual(DATASET_FILES);
    expect(DATASET_FILES.length).toBe(373);
    expect(inventory.meta.stats.verifiedDatasets).toBe(373);
    const schemes = new Set(DATASET_FILES.map((f) => f.split('/')[1]));
    expect([...schemes].sort()).toEqual(['f-scheme', 'k-scheme']);
  });

  it('passes JSON Schema validation for all 373 datasets', () => {
    const failures: string[] = [];
    for (const file of DATASET_FILES) {
      const data = readDataset(file);
      if (!validateSchema(data)) {
        failures.push(`${file}: ${JSON.stringify(validateSchema.errors?.slice(0, 2))}`);
      }
    }
    expect(failures).toEqual([]);
  });

  it('passes the dependency-free logical validator for all 373 datasets', () => {
    const failures: string[] = [];
    for (const file of DATASET_FILES) {
      const result = validateSemesterDataset(readDataset(file));
      if (!result.valid) failures.push(`${file}: ${summarizeIssues(result.issues)}`);
    }
    expect(failures).toEqual([]);
  });

  it('reconciles every dataset with its index entry and official total row', () => {
    for (const entry of inventory.meta.datasets) {
      const ds = readDataset(entry.path);
      expect(ds.id, entry.path).toBe(`${entry.schemeId}:${entry.branchId}:sem-${entry.semester}`);
      expect(ds.semester).toBe(entry.semester);
      expect(ds.totalMaximumMarks).toBe(entry.totalMaximumMarks);
      expect(ds.totalCredits).toBe(entry.totalCredits);
      expect(ds.officialTotals.maximumMarks).toBe(entry.totalMaximumMarks);
      expect(ds.officialTotals.credits).toBe(entry.totalCredits);
      expect(entry.compulsory).toBe(ds.subjects.length);
      expect(entry.electiveGroups).toBe(ds.electiveGroups.length);
      expect(entry.subjects).toBe(ds.subjects.length + ds.electiveGroups.reduce((n, g) => n + g.options.length, 0));
      expect(entry.totalMaximumMarks).toBe(
        ds.subjects.reduce((sum, s) => sum + s.totalMaximumMarks, 0) +
          ds.electiveGroups.reduce((sum, g) => sum + g.options[0].totalMaximumMarks * g.choose, 0),
      );
    }
  });

  it('matches the headline inventory counts', () => {
    const stats = inventory.meta.stats;
    expect(stats.identifiedProgrammeListings).toBe(121);
    expect(inventory.programmes).toHaveLength(121);
    expect(stats.verifiedDatasets).toBe(373);
    expect(stats.verifiedCompulsorySubjects).toBe(2204);
    expect(stats.verifiedElectiveOptions).toBe(360);
    expect(stats.verifiedElectiveGroups).toBe(114);
    expect(stats.verifiedSubjectsIncludingElectiveOptions).toBe(2564);
    expect(stats.verifiedProgrammeSchemes).toBe(65);
    expect(stats.pendingProgrammeSchemes).toBe(56);
    expect(stats.annualOnlyProgrammeSchemes).toBe(3);
    const k = inventory.meta.schemeCounts['k-scheme'];
    const f = inventory.meta.schemeCounts['f-scheme'];
    expect(k).toMatchObject({ programmes: 59, verifiedProgrammes: 57, datasets: 326, annualOnly: 2 });
    expect(f).toMatchObject({ programmes: 9, verifiedProgrammes: 8, datasets: 47, annualOnly: 1 });
    expect(inventory.meta.schemeCounts['i-scheme']).toMatchObject({ programmes: 52, verifiedProgrammes: 0, datasets: 0 });
    expect(inventory.meta.schemeCounts['j-scheme']).toMatchObject({ programmes: 1, verifiedProgrammes: 0, datasets: 0 });

    let compulsory = 0;
    let electiveOptions = 0;
    let groups = 0;
    for (const file of DATASET_FILES) {
      const ds = readDataset(file);
      compulsory += ds.subjects.length;
      electiveOptions += ds.electiveGroups.reduce((n, g) => n + g.options.length, 0);
      groups += ds.electiveGroups.length;
    }
    expect({ compulsory, electiveOptions, groups }).toEqual({
      compulsory: stats.verifiedCompulsorySubjects,
      electiveOptions: stats.verifiedElectiveOptions,
      groups: stats.verifiedElectiveGroups,
    });
  });

  it('recomputes totals and credits identically to the single-option elective policy', () => {
    for (const file of DATASET_FILES) {
      const ds = readDataset(file);
      for (const g of ds.electiveGroups) {
        expect(g.choose, `${file} ${g.id}`).toBe(1);
        const first = g.options[0];
        for (const option of g.options) {
          expect(option.credits).toBe(first.credits);
          expect(option.totalMaximumMarks).toBe(first.totalMaximumMarks);
        }
      }
      const credits =
        ds.subjects.reduce((s, x) => s + x.credits, 0) +
        ds.electiveGroups.reduce((s, g) => s + g.options[0].credits, 0);
      expect(credits, file).toBe(ds.totalCredits);
    }
  });

  it('keeps the research inventory and the app inventory in sync', () => {
    expect(researchInventory.meta.stats).toEqual(inventory.meta.stats);
    expect(researchInventory.meta.datasets).toEqual(inventory.meta.datasets);
    expect(researchInventory.programmes.length).toBe(inventory.programmes.length);
  });

  it('never publishes I-Scheme, J-Scheme or annual-pattern curricula as semester datasets', () => {
    for (const programme of inventory.programmes) {
      for (const scheme of programme.schemes) {
        if (scheme.id === 'i-scheme' || scheme.id === 'j-scheme') {
          expect(scheme.verificationStatus, `${scheme.id}/${programme.id}`).toBe('needs-verification');
          expect(scheme.datasetCount ?? 0, `${scheme.id}/${programme.id}`).toBe(0);
          expect(
            inventory.meta.datasets.some((d) => d.schemeId === scheme.id && d.branchId === programme.id),
          ).toBe(false);
        }
        if (scheme.pattern === 'annual') {
          expect(scheme.verificationStatus).toBe('not-available-semester');
          expect(scheme.availableSemesters).toEqual([]);
        }
        if (scheme.verificationStatus === 'verified') {
          expect(scheme.pattern).toBe('semester');
          expect(scheme.availableSemesters.length).toBeGreaterThan(0);
          expect(scheme.datasetCount).toBe(scheme.availableSemesters.length);
        }
      }
    }
    expect(existsSync(path.join(ROOT, 'public', 'data', 'i-scheme'))).toBe(false);
    expect(existsSync(path.join(ROOT, 'public', 'data', 'j-scheme'))).toBe(false);
  });

  it('has a consistent source registry for every published dataset and pending programme', () => {
    expect(registry.sources).toHaveLength(429);
    const verified = registry.sources.filter((s) => s.status === 'verified');
    const pending = registry.sources.filter((s) => s.status === 'needs-verification');
    const annual = registry.sources.filter((s) => s.status === 'not-available-semester');
    expect(verified).toHaveLength(373);
    expect(pending).toHaveLength(53);
    expect(annual).toHaveLength(3);

    for (const entry of verified) {
      const publicFile = entry.file!.replace(/^public\//, '');
      expect(DATASET_FILES, entry.file).toContain(publicFile);
      const ds = readDataset(publicFile);
      expect(ds.officialTotals).toEqual(entry.officialTableTotal);
      expect(ds.source.verified).toBe(true);
      expect(ds.source.locator).toBe(entry.locator);
    }
    for (const entry of [...pending, ...annual]) {
      expect(entry.file).toBeUndefined();
      expect(entry.status).not.toBe('verified');
    }
    // Pending entries are exactly all I-Scheme + J-Scheme programme listings.
    expect(pending.every((e) => e.schemeId === 'i-scheme' || e.schemeId === 'j-scheme')).toBe(true);
    expect(pending.filter((e) => e.schemeId === 'j-scheme')).toHaveLength(1);
    expect(pending.filter((e) => e.schemeId === 'i-scheme')).toHaveLength(52);
    expect(annual.map((e) => e.programmeCode).sort()).toEqual(['MS', 'MZ', 'PMS']);
  });

  it('every dataset records an official https source and reconciliation note', () => {
    const disallowedHosts = /^(?!https:\/\/([a-z0-9-]+\.)*msbte\.(ac\.in|edu\.in))/i;
    for (const file of DATASET_FILES) {
      const ds = readDataset(file);
      expect(ds.source.verified, file).toBe(true);
      expect(ds.source.portalUrl, file).toBe('https://econtent.msbte.edu.in/curriculum_search/');
      expect(ds.source.documentUrl, file).not.toMatch(disallowedHosts);
      expect(ds.source.documentUrl, file).toMatch(/^https:\/\/services\.msbte\.edu\.in\/scheme_digi\/fetch_scheme_api$/);
      for (const s of [...ds.subjects, ...ds.electiveGroups.flatMap((g) => g.options)]) {
        expect(s.source.verified, `${file} ${s.code}`).toBe(true);
        expect(s.source.documentUrl, `${file} ${s.code}`).toMatch(/^https:\/\/services\.msbte\.edu\.in\//);
      }
    }
  });

  it('contains no duplicate subject codes within any dataset', () => {
    for (const file of DATASET_FILES) {
      const ds = readDataset(file);
      const codes = [
        ...ds.subjects.map((s) => s.code),
        ...ds.electiveGroups.flatMap((g) => g.options.map((o) => o.code)),
      ];
      expect(new Set(codes).size, file).toBe(codes.length);
    }
  });
});

describe('validator rejects tampered datasets', () => {
  const base = () => clone(readDataset('data/k-scheme/computer-engineering/sem-1.json'));

  it('accepts the untampered fixture', () => {
    expect(validateSemesterDataset(base()).valid).toBe(true);
  });

  it('flags a semester total that disagrees with the official Total row or recomputation', () => {
    const ds = base();
    ds.totalMaximumMarks += 5;
    const codes = validateSemesterDataset(ds).issues.map((i) => i.code);
    expect(codes).toContain('DATASET_TOTAL_MISMATCH');
    expect(codes).toContain('TOTAL_MARKS_RECOMPUTE');
  });

  it('flags credits mismatches', () => {
    const ds = base();
    ds.totalCredits += 1;
    const codes = validateSemesterDataset(ds).issues.map((i) => i.code);
    expect(codes).toContain('DATASET_CREDITS_MISMATCH');
    expect(codes).toContain('TOTAL_CREDITS_RECOMPUTE');
  });

  it('flags subject component maxima that do not sum to the subject total', () => {
    const ds = base();
    ds.subjects[0].components[0].max += 1;
    const result = validateSemesterDataset(ds);
    expect(result.valid).toBe(false);
    expect(result.issues.map((i) => i.code)).toContain('SUBJECT_TOTAL_MISMATCH');
  });

  it('flags an aggregate rule that does not match the printed minimum convention', () => {
    const ds = base();
    const theoryRule = ds.subjects[0].passRules.find((r) => r.type === 'aggregate_min')!;
    if (theoryRule.type === 'aggregate_min') theoryRule.min = 45;
    // The validator enforces structure, not a hard-coded 40; the rule stays valid and the data must reflect the official table.
    expect(validateSemesterDataset(ds).valid).toBe(true);

    const tampered = base();
    const subj = tampered.subjects.find((s) => s.passRules.some((r) => r.type === 'aggregate_min'))!;
    subj.passRules = subj.passRules.filter((r) => r.type !== 'aggregate_min');
    expect(validateSemesterDataset(tampered).issues.map((i) => i.code)).toContain('THEORY_AGGREGATE_RULE_COUNT');
  });

  it('flags component-minimum rules that disagree with the component minimum or are missing', () => {
    const ds = base();
    const bms = ds.subjects.find((s) => s.code === '311302')!;
    const slaRule = bms.passRules.find((r) => r.type === 'component_min' && r.components.includes('SLA'))!;
    if (slaRule.type === 'component_min') slaRule.min = 11;
    expect(validateSemesterDataset(ds).issues.map((i) => i.code)).toContain('COMPONENT_RULE_MIN_MISMATCH');

    const missing = base();
    const bms2 = missing.subjects.find((s) => s.code === '311302')!;
    bms2.passRules = bms2.passRules.filter((r) => !(r.type === 'component_min' && r.components.includes('SLA')));
    expect(validateSemesterDataset(missing).issues.map((i) => i.code)).toContain('SEPARATE_MIN_RULES_MISMATCH');
  });

  it('flags a pass rule that references a missing component or exceeds available marks', () => {
    const ds = base();
    const bms = ds.subjects.find((s) => s.code === '311302')!;
    const rule = bms.passRules.find((r) => r.type === 'aggregate_min')!;
    if (rule.type === 'aggregate_min') rule.components = ['FA-TH', 'SLA'];
    expect(validateSemesterDataset(ds).issues.map((i) => i.code)).toContain('AGGREGATE_ON_SEPARATE');

    const ds2 = base();
    const bms2 = ds2.subjects.find((s) => s.code === '311302')!;
    const rule2 = bms2.passRules.find((r) => r.type === 'aggregate_min')!;
    if (rule2.type === 'aggregate_min') rule2.min = 101;
    expect(validateSemesterDataset(ds2).issues.map((i) => i.code)).toContain('PASS_RULE_MIN_EXCEEDS_MAX');
  });

  it('flags a theory subject with a separate component minimum', () => {
    const ds = base();
    const bms = ds.subjects.find((s) => s.code === '311302')!;
    const fa = bms.components.find((c) => c.key === 'FA-TH')!;
    fa.min = 10;
    fa.separatePassingRequired = true;
    expect(validateSemesterDataset(ds).issues.map((i) => i.code)).toContain('THEORY_SEPARATE_MIN');
  });

  it('flags duplicated subject codes across compulsory and elective lists', () => {
    const ds = clone(readDataset('data/k-scheme/computer-engineering/sem-5.json'));
    ds.electiveGroups[0].options[1] = clone(ds.electiveGroups[0].options[0]);
    const codes = validateSemesterDataset(ds).issues.map((i) => i.code);
    expect(codes).toContain('SUBJECT_ID_DUPLICATE');
    expect(codes).toContain('SUBJECT_CODE_DUPLICATE');
  });

  it('flags elective options that differ in credits or maximum marks', () => {
    const ds = clone(readDataset('data/k-scheme/computer-engineering/sem-5.json'));
    ds.electiveGroups[0].options[1].credits += 1;
    ds.electiveGroups[0].options[1].totalMaximumMarks += 10;
    const codes = validateSemesterDataset(ds).issues.map((i) => i.code);
    expect(codes).toContain('ELECTIVE_OPTION_CREDITS_MISMATCH');
    expect(codes).toContain('ELECTIVE_OPTION_TOTAL_MISMATCH');
  });

  it('rejects an elective group that is not "choose exactly one"', () => {
    const ds = clone(readDataset('data/k-scheme/computer-engineering/sem-5.json'));
    ds.electiveGroups[0].choose = 3;
    expect(validateSemesterDataset(ds).issues.map((i) => i.code)).toContain('GROUP_CHOOSE');
  });

  it('rejects unverified datasets, bad codes, non-integer flags and unresolved issues', () => {
    const ds = base();
    (ds.source as { verified: boolean }).verified = false;
    ds.subjects[0].code = 'ABC';
    ds.subjects[0].components[0].allowDecimal = true;
    ds.issues = ['unresolved'];
    ds.status = 'draft' as 'complete';
    const codes = validateSemesterDataset(ds).issues.map((i) => i.code);
    expect(codes).toEqual(
      expect.arrayContaining([
        'DATASET_SOURCE_UNVERIFIED',
        'SUBJECT_CODE',
        'SUBJECT_ID',
        'COMPONENT_DECIMAL',
        'DATASET_ISSUES',
        'DATASET_STATUS',
      ]),
    );
  });

  it('handles non-object input and missing fields without throwing', () => {
    expect(validateSemesterDataset(null).valid).toBe(false);
    expect(validateSemesterDataset('nope').issues[0].code).toBe('DATASET_TYPE');
    const missing = validateSemesterDataset({ id: 'x' });
    expect(missing.valid).toBe(false);
    expect(missing.issues.every((i) => i.code === 'DATASET_FIELD_MISSING')).toBe(true);
  });

  it('JSON Schema separately rejects wrong types and unknown properties', () => {
    const ds = base() as unknown as Record<string, unknown>;
    ds.extra = true;
    expect(validateSchema(ds)).toBe(false);
    const ds2 = base();
    (ds2 as unknown as Record<string, unknown>).semester = '1';
    expect(validateSchema(ds2)).toBe(false);
  });

  it('summarizeIssues limits the output and reports remaining count', () => {
    const many = Array.from({ length: 8 }, (_, i) => ({
      path: `$[${i}]`,
      code: 'X',
      message: 'bad',
      severity: 'error' as const,
    }));
    const summary = summarizeIssues(many, 3);
    expect(summary).toContain('$[0]: bad');
    expect(summary).toContain('…and 5 more');
  });
});

describe('result rules configuration', () => {
  it('declares the indicative default bands and a disclaimer', () => {
    expect(RESULT_RULES.status).toBe('indicative');
    expect(RESULT_RULES.defaultBands).toEqual({ distinction: 75, first: 60, second: 50, pass: 40 });
    expect(RESULT_RULES.bandEvaluation).toBe('descending-minimum-inclusive');
    expect(RESULT_RULES.disclaimer.toLowerCase()).toContain('not the official msbte result classification');
    expect(RESULT_RULES.bands.map((b) => b.id)).toEqual(['distinction', 'first', 'second', 'pass', 'fail']);
    expect(RESULT_RULES.ui.editableThresholds).toEqual(['distinction', 'first', 'second', 'pass']);
  });

  it('isValidThresholds guards stored preference values', () => {
    expect(isValidThresholds({ ...DEFAULT_THRESHOLDS })).toBe(true);
    expect(isValidThresholds(null)).toBe(false);
    expect(isValidThresholds({ distinction: 75, first: 60, second: 50 })).toBe(false);
    expect(isValidThresholds({ distinction: '75', first: 60, second: 50, pass: 40 })).toBe(false);
    expect(resolveThresholds({ distinction: 200, first: 60, second: 50, pass: 40 })).toEqual(DEFAULT_THRESHOLDS);
  });
});

describe('translations', () => {
  it('has complete English and Marathi dictionaries with identical keys', () => {
    const enKeys = Object.keys(dictionaries.en).sort();
    const mrKeys = Object.keys(dictionaries.mr).sort();
    expect(mrKeys).toEqual(enKeys);
    for (const key of enKeys) {
      expect(dictionaries.en[key as keyof typeof dictionaries.en].length, key).toBeGreaterThan(0);
      expect(dictionaries.mr[key as keyof typeof dictionaries.mr].length, key).toBeGreaterThan(0);
    }
  });

  it('substitutes placeholders and leaves unknown placeholders untouched', () => {
    expect(translate('en', 'calc.title', { branch: 'Computer Engineering', n: 1 })).toBe(
      'Computer Engineering — Semester 1 Marks Calculator',
    );
    expect(translate('mr', 'calc.eyebrow', { scheme: 'K-Scheme', n: 5 })).toBe('K-Scheme · सेमिस्टर 5');
    expect(translate('en', 'calc.title', { branch: 'X' })).toContain('{n}');
    expect(translate('en', 'home.stat.semesters')).toBe('Verified semester calculators');
  });
});

describe('storage', () => {
  function installStorage() {
    const map = new Map<string, string>();
    const localStorage = {
      get length() {
        return map.size;
      },
      key: (i: number) => [...map.keys()][i] ?? null,
      getItem: (k: string) => (map.has(k) ? map.get(k)! : null),
      setItem: (k: string, v: string) => {
        map.set(k, String(v));
      },
      removeItem: (k: string) => {
        map.delete(k);
      },
      clear: () => map.clear(),
    };
    vi.stubGlobal('window', { localStorage });
    return { map, localStorage };
  }

  it('round-trips marks and elective selections per dataset', () => {
    installStorage();
    const id = 'k-scheme:computer-engineering:sem-5';
    expect(loadSemesterState(id)).toBeNull();
    expect(loadSemesterInput(id)).toBeNull();

    expect(
      saveSemesterState(id, {
        marks: { '315319': { 'FA-TH': '25', 'SA-TH': ' 60 ', SLA: '' }, '315321': { 'FA-TH': 30 } },
        selections: { 'group-1': '315321' },
      }),
    ).toBe(true);

    const restored = loadSemesterState(id);
    expect(restored).not.toBeNull();
    expect(restored!.version).toBe(1);
    expect(restored!.updatedAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    expect(restored!.marks).toEqual({ '315319': { 'FA-TH': '25', 'SA-TH': '60' }, '315321': { 'FA-TH': '30' } });
    expect(restored!.selections).toEqual({ 'group-1': '315321' });
    expect(loadSemesterInput(id)).toEqual({ marks: restored!.marks, selections: restored!.selections });

    // Marks and selections for unselected options stay separate per dataset id.
    expect(loadSemesterState('k-scheme:computer-engineering:sem-1')).toBeNull();

    clearSemesterState(id);
    expect(loadSemesterState(id)).toBeNull();
  });

  it('keeps zero marks as strings and ignores malformed stored JSON', () => {
    const { map } = installStorage();
    const id = 'k-scheme:computer-engineering:sem-1';
    saveSemesterState(id, { marks: { '311302': { 'FA-TH': '0' } } });
    expect(loadSemesterState(id)!.marks).toEqual({ '311302': { 'FA-TH': '0' } });

    map.set(semesterStateKey(id), '{not json');
    expect(loadSemesterState(id)).toBeNull();
    map.set(semesterStateKey(id), JSON.stringify({ marks: 'oops', selections: 42, version: 1 }));
    expect(loadSemesterState(id)).toEqual({ version: 1, marks: {}, selections: {}, updatedAt: '' });
    map.set(semesterStateKey(id), JSON.stringify(null));
    expect(loadSemesterState(id)).toBeNull();
  });

  it('sanitizes corrupted component values on read', () => {
    const { map } = installStorage();
    const id = 'k-scheme:computer-engineering:sem-1';
    map.set(
      semesterStateKey(id),
      JSON.stringify({
        version: 1,
        marks: { '311302': { 'FA-TH': 12, 'SA-TH': '  ', SLA: null, bogus: {}, other: true } },
        selections: { 'group-1': 'x', 'group-2': '', 'group-3': 7 },
      }),
    );
    expect(loadSemesterState(id)).toMatchObject({
      marks: { '311302': { 'FA-TH': '12' } },
      selections: { 'group-1': 'x' },
    });
  });

  it('round-trips the balanced-plan base separately from semester state', () => {
    installStorage();
    const id = 'k-scheme:computer-engineering:sem-6';
    expect(loadPlanBase(id)).toBeNull();

    saveSemesterState(id, { marks: { '316315': { 'FA-TH': '25' } } });
    expect(
      savePlanBase(id, {
        baseMarks: { '316315': { 'FA-TH': '10' } },
        appliedMarks: { '316315': { 'FA-TH': '25' } },
        target: 85,
      }),
    ).toBe(true);
    expect(loadPlanBase(id)).toEqual({
      version: 1,
      baseMarks: { '316315': { 'FA-TH': '10' } },
      appliedMarks: { '316315': { 'FA-TH': '25' } },
      target: 85,
    });
    // Plan-base data stays separate from the saved semester marks/input.
    expect(loadSemesterInput(id)).toEqual({ marks: { '316315': { 'FA-TH': '25' } }, selections: {} });
    expect(planBaseKey(id)).not.toBe(semesterStateKey(id));

    // Invalid targets are rejected without overwriting the valid plan base.
    expect(savePlanBase(id, { baseMarks: {}, appliedMarks: {}, target: 150 })).toBe(false);
    expect(loadPlanBase(id)!.target).toBe(85);

    clearPlanBase(id);
    expect(loadPlanBase(id)).toBeNull();
  });

  it('persists theme, language, thresholds and target preferences with safe defaults', () => {
    installStorage();
    expect(loadTheme()).toBe('light');
    expect(loadLanguage()).toBe('en');
    expect(loadThresholds()).toEqual(DEFAULT_THRESHOLDS);
    expect(loadTargetPercentage()).toBe(DEFAULT_TARGET_PERCENTAGE);
    expect(STORAGE_PREFIX).toBe('msbte-mc:v1');

    for (const theme of ['dark', 'system', 'light'] as ThemePreference[]) {
      saveTheme(theme);
      expect(loadTheme()).toBe(theme);
    }
    saveLanguage('mr');
    expect(loadLanguage()).toBe('mr');

    const custom = { distinction: 85, first: 70, second: 55, pass: 35 };
    expect(saveThresholds(custom)).toBe(true);
    expect(loadThresholds()).toEqual(custom);
    // Saving invalid thresholds falls back to defaults rather than persisting nonsense.
    saveThresholds({ distinction: 40, first: 60, second: 50, pass: 30 });
    expect(loadThresholds()).toEqual(DEFAULT_THRESHOLDS);
    clearThresholds();
    expect(loadThresholds()).toEqual(DEFAULT_THRESHOLDS);

    saveTargetPercentage(66);
    expect(loadTargetPercentage()).toBe(66);
    saveTargetPercentage(150);
    expect(loadTargetPercentage()).toBe(66);
    saveTargetPercentage(Number.NaN);
    expect(loadTargetPercentage()).toBe(66);
  });

  it('degrades silently when localStorage is unavailable or throws', () => {
    vi.stubGlobal('window', undefined);
    expect(loadSemesterState('x')).toBeNull();
    expect(saveSemesterState('x', { marks: {} })).toBe(false);
    expect(loadTheme()).toBe('light');
    expect(() => saveTheme('dark')).not.toThrow();
    expect(loadThresholds()).toEqual(DEFAULT_THRESHOLDS);
    expect(loadTargetPercentage()).toBe(DEFAULT_TARGET_PERCENTAGE);

    vi.stubGlobal('window', {
      localStorage: {
        getItem: () => {
          throw new Error('blocked');
        },
        setItem: () => {
          throw new Error('quota');
        },
        removeItem: () => {
          throw new Error('blocked');
        },
      },
    });
    expect(loadLanguage()).toBe('en');
    expect(saveLanguage('mr')).toBeUndefined();
    expect(() => clearSemesterState('x')).not.toThrow();
    expect(loadSemesterState('x')).toBeNull();
  });
});

describe('data loader', () => {
  afterEach(() => clearDatasetCache());

  it('resolves indexed dataset paths', () => {
    const entry = getDatasetEntry('k-scheme', 'computer-engineering', 1);
    expect(entry).toBeDefined();
    expect(entry!.path).toBe('data/k-scheme/computer-engineering/sem-1.json');
    expect(getDatasetEntry('i-scheme', 'co', 1)).toBeUndefined();
    expect(getDatasetEntry('k-scheme', 'computer-engineering', 8)).toBeUndefined();
  });

  it('fetches, validates and caches datasets', async () => {
    const realFetch = readFileSync(path.join(ROOT, 'public', 'data', 'k-scheme', 'computer-engineering', 'sem-1.json'), 'utf8');
    const fetchImpl = vi.fn(async (_input: RequestInfo | URL, _init?: RequestInit) => new Response(realFetch, { status: 200 }));
    const first = await loadSemesterDataset('k-scheme', 'computer-engineering', 1, {
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });
    const second = await loadSemesterDataset('k-scheme', 'computer-engineering', 1, {
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });
    expect(first.id).toBe('k-scheme:computer-engineering:sem-1');
    expect(second).toBe(first);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    expect(fetchImpl.mock.calls[0][0]).toBe('/data/k-scheme/computer-engineering/sem-1.json');
  });

  it('rejects unknown datasets, HTTP errors, invalid JSON and invalid datasets, and does not cache failures', async () => {
    await expect(loadSemesterDataset('i-scheme', 'co', 1)).rejects.toMatchObject({ code: 'not-found' });

    const http = vi.fn(async () => new Response('missing', { status: 404 }));
    await expect(
      loadSemesterDataset('k-scheme', 'computer-engineering', 1, { fetchImpl: http as unknown as typeof fetch }),
    ).rejects.toMatchObject({ code: 'network' });

    const network = vi.fn(async () => {
      throw new Error('offline');
    });
    await expect(
      loadSemesterDataset('k-scheme', 'computer-engineering', 1, { fetchImpl: network as unknown as typeof fetch }),
    ).rejects.toMatchObject({ code: 'network' });

    const badJson = vi.fn(async () => new Response('{oops', { status: 200 }));
    await expect(
      loadSemesterDataset('k-scheme', 'computer-engineering', 1, { fetchImpl: badJson as unknown as typeof fetch }),
    ).rejects.toMatchObject({ code: 'invalid' });

    const invalid = vi.fn(async () => new Response(JSON.stringify({ id: 'fake' }), { status: 200 }));
    await expect(
      loadSemesterDataset('k-scheme', 'computer-engineering', 1, { fetchImpl: invalid as unknown as typeof fetch }),
    ).rejects.toMatchObject({ code: 'invalid' });

    // A later successful call still works because failures are not cached.
    const realFetch = readFileSync(path.join(ROOT, 'public', 'data', 'k-scheme', 'computer-engineering', 'sem-1.json'), 'utf8');
    const ok = vi.fn(async () => new Response(realFetch, { status: 200 }));
    const ds = await loadSemesterDataset('k-scheme', 'computer-engineering', 1, {
      fetchImpl: ok as unknown as typeof fetch,
    });
    expect(ds.id).toBe('k-scheme:computer-engineering:sem-1');
  });
});
