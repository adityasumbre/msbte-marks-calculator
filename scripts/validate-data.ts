/**
 * Validates every published MSBTE dataset, the inventory, the source registry
 * and the result-rules configuration. Run with `npm run validate-data`.
 *
 * Also rewrites `research/DATA-VALIDATION-REPORT.md` from the live run.
 */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { validateSemesterDataset } from '../src/lib/validation';
import type {
  DatasetIndexEntry,
  Inventory,
  ProgrammeScheme,
  SchemeId,
  SemesterDataset,
  SourceRegistry,
} from '../src/types/curriculum';

const require = createRequire(import.meta.url);
const Ajv2020 = require('ajv/dist/2020');

const ROOT = process.cwd();
const DATA_DIR = path.join(ROOT, 'public', 'data');
const REPORT_PATH = path.join(ROOT, 'research', 'DATA-VALIDATION-REPORT.md');
const SCHEMES: SchemeId[] = ['k-scheme', 'f-scheme', 'i-scheme', 'j-scheme'];
const VERIFIED_SCHEMES: SchemeId[] = ['k-scheme', 'f-scheme'];
const COMPONENT_KEYS = new Set(['FA-TH', 'SA-TH', 'FA-PR', 'SA-PR', 'SLA']);

interface Problem {
  check: string;
  file: string;
  message: string;
}

const problems: Problem[] = [];
const checks = new Map<string, number>();
const add = (check: string, file: string, message: string): void => {
  problems.push({ check, file, message });
};
const pass = (check: string, file = '*'): void => {
  checks.set(check, (checks.get(check) ?? 0) + 1);
};

function readJson<T>(relPath: string): T {
  return JSON.parse(fs.readFileSync(path.join(ROOT, relPath), 'utf8')) as T;
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function listJsonFiles(dir: string, prefix = ''): string[] {
  if (!fs.existsSync(dir)) return [];
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
    if (entry.isDirectory()) out.push(...listJsonFiles(path.join(dir, entry.name), rel));
    else if (entry.name.endsWith('.json')) out.push(rel);
  }
  return out.sort();
}

// ---------------------------------------------------------------------------
// Load inputs
// ---------------------------------------------------------------------------
const schema = readJson<Record<string, unknown>>('schemas/semester.schema.json');
const inventory = readJson<Inventory>('research/msbte-program-inventory.json');
const srcInventory = readJson<Inventory>('src/data/inventory.json');
const registry = readJson<SourceRegistry>('research/source-registry.json');
const resultRules = readJson<Record<string, unknown>>('config/result-rules.json');

const ajv = new Ajv2020({ allErrors: true, strict: false });
const validateSchema = ajv.compile(schema);

// ---------------------------------------------------------------------------
// Check: result-rules configuration
// ---------------------------------------------------------------------------
function validateRulesConfig(): void {
  const file = 'config/result-rules.json';
  const file_ = file;
  const defaults = resultRules.defaultBands;
  if (!isRecord(defaults)) {
    add('Result-rules config', file_, 'defaultBands must be an object.');
    return;
  }
  const keys = ['distinction', 'first', 'second', 'pass'] as const;
  for (const k of keys) {
    const v = defaults[k];
    if (typeof v !== 'number' || !Number.isFinite(v) || v < 0 || v > 100) {
      add('Result-rules config', file_, `defaultBands.${k} must be a number between 0 and 100.`);
    }
  }
  const d = Number(defaults.distinction);
  const f = Number(defaults.first);
  const s = Number(defaults.second);
  const p = Number(defaults.pass);
  if (!(p < s && s < f && f < d && d <= 100)) {
    add('Result-rules config', file_, 'Bands must be strictly ascending: pass < second < first < distinction <= 100.');
  }
  pass('Result-rules config', file_);
  if (resultRules.status !== 'indicative') {
    add('Result-rules config', file_, 'status must be "indicative" (not an official MSBTE classification).');
  } else pass('Result-rules config', file_);
  const policy = resultRules.passRulePolicy;
  if (!isRecord(policy) || policy.requiresAllSelectedSubjectsPassed !== true) {
    add('Result-rules config', file_, 'passRulePolicy.requiresAllSelectedSubjectsPassed must be true.');
  } else pass('Result-rules config', file_);
  if (typeof resultRules.disclaimer !== 'string' || !/not the official/i.test(resultRules.disclaimer)) {
    add('Result-rules config', file_, 'disclaimer must clearly state the bands are not official MSBTE classification.');
  } else pass('Result-rules config', file_);
  const bands = resultRules.bands;
  if (!Array.isArray(bands) || bands.length !== 5) {
    add('Result-rules config', file_, 'bands must list the five indicative bands.');
    return;
  }
  const expected: Record<string, number> = { distinction: d, first: f, second: s, pass: p, fail: 0 };
  for (const band of bands) {
    if (!isRecord(band) || typeof band.id !== 'string' || band.id in expected === false) {
      add('Result-rules config', file_, 'Each band needs a known id.');
      continue;
    }
    if (band.minPercentage !== expected[band.id]) {
      add('Result-rules config', file_, `Band "${band.id}" minimum ${String(band.minPercentage)} must equal ${expected[band.id]}.`);
    }
  }
  pass('Result-rules config', file_);
}
validateRulesConfig();

// ---------------------------------------------------------------------------
// Check: inventory structure and cross-file consistency
// ---------------------------------------------------------------------------
const inventoryFile = 'research/msbte-program-inventory.json';
if (JSON.stringify(inventory) !== JSON.stringify(srcInventory)) {
  add('Inventory copies identical', 'src/data/inventory.json', 'src/data/inventory.json differs from research/msbte-program-inventory.json.');
} else {
  pass('Inventory copies identical', 'src/data/inventory.json');
}

const schemeIds = new Set(inventory.schemes.map((s) => s.id));
for (const sid of SCHEMES) {
  if (!schemeIds.has(sid)) add('Inventory structure', inventoryFile, `Missing scheme "${sid}".`);
}
pass('Inventory structure', inventoryFile);

const programmeSchemeKeys = new Set<string>();
const programmeSchemeIndex = new Map<string, { programmeName: string; programmeCode: string; scheme: ProgrammeScheme }>();
const inventoryDatasets = new Map<string, DatasetIndexEntry>();
const datasetsByScheme = new Map<SchemeId, DatasetIndexEntry[]>();
for (const sid of SCHEMES) datasetsByScheme.set(sid, []);

if (!Array.isArray(inventory.programmes)) {
  add('Inventory structure', inventoryFile, 'programmes must be an array.');
}

const computedSchemeCounts: Record<string, { programmes: number; verifiedProgrammes: number; pendingProgrammes: number; datasets: number; annualOnly: number }> = {};
for (const sid of SCHEMES) computedSchemeCounts[sid] = { programmes: 0, verifiedProgrammes: 0, pendingProgrammes: 0, datasets: 0, annualOnly: 0 };

for (const p of inventory.programmes ?? []) {
  if (!Array.isArray(p.schemes) || p.schemes.length === 0) {
    add('Inventory structure', inventoryFile, `Programme ${String(p.programCode)} has no scheme entry.`);
    continue;
  }
  for (const sc of p.schemes) {
    if (!SCHEMES.includes(sc.id)) {
      add('Inventory structure', inventoryFile, `Programme ${p.programCode} references unknown scheme "${String(sc.id)}".`);
      continue;
    }
    const key = `${sc.id}:${p.id}`;
    if (programmeSchemeKeys.has(key)) {
      add('Inventory structure', inventoryFile, `Duplicate programme-scheme key "${key}".`);
    }
    programmeSchemeKeys.add(key);
    programmeSchemeIndex.set(key, { programmeName: p.name, programmeCode: p.programCode, scheme: sc });
    const counts = computedSchemeCounts[sc.id];
    counts.programmes += 1;
    if (sc.verificationStatus === 'verified') counts.verifiedProgrammes += 1;
    else counts.pendingProgrammes += 1;
    if (sc.verificationStatus === 'not-available-semester') counts.annualOnly += 1;

    if (!Array.isArray(sc.availableSemesters)) {
      add('Inventory structure', inventoryFile, `${key}: availableSemesters must be an array.`);
      continue;
    }
    const uniqueSems = new Set(sc.availableSemesters);
    if (uniqueSems.size !== sc.availableSemesters.length) add('Inventory structure', inventoryFile, `${key}: duplicate semesters in availableSemesters.`);
    if (sc.availableSemesters.some((n) => !Number.isInteger(n) || n < 1 || n > 8)) {
      add('Inventory structure', inventoryFile, `${key}: availableSemesters must be integers 1..8.`);
    }
    if ([...sc.availableSemesters].sort((a, b) => a - b).join(',') !== sc.availableSemesters.join(',')) {
      add('Inventory structure', inventoryFile, `${key}: availableSemesters must be sorted ascending.`);
    }
    if (VERIFIED_SCHEMES.includes(sc.id)) {
      if (sc.verificationStatus === 'verified') {
        if (sc.datasetCount !== sc.availableSemesters.length) {
          add('Inventory structure', inventoryFile, `${key}: datasetCount ${String(sc.datasetCount)} does not equal availableSemesters length ${sc.availableSemesters.length}.`);
        }
        counts.datasets += sc.datasetCount ?? 0;
      } else if (sc.verificationStatus === 'not-available-semester') {
        if (sc.availableSemesters.length !== 0) {
          add('Inventory structure', inventoryFile, `${key}: annual-pattern curriculum must not advertise semesters.`);
        }
        if (sc.pattern !== 'annual') add('Inventory structure', inventoryFile, `${key}: annual-pattern entry must have pattern "annual".`);
        if (typeof sc.reason !== 'string' || sc.reason.length < 20) add('Inventory structure', inventoryFile, `${key}: annual-pattern entry must explain the reason.`);
      } else {
        add('Inventory structure', inventoryFile, `${key}: verified K/F schemes may only be "verified" or "not-available-semester".`);
      }
    } else {
      if (sc.verificationStatus !== 'needs-verification' && sc.verificationStatus !== 'officially-unpublished') {
        add('Inventory structure', inventoryFile, `${key}: I/J listings must be marked needs-verification (or officially-unpublished).`);
      }
      if (typeof sc.reason !== 'string' || sc.reason.length < 20) add('Inventory structure', inventoryFile, `${key}: pending entry must explain why no calculator is published.`);
    }
  }
  pass('Inventory structure', inventoryFile);
}

for (const entry of inventory.meta.datasets) {
  const expectedPath = `${entry.schemeId}/${entry.branchId}/sem-${entry.semester}.json`;
  if (inventoryDatasets.has(expectedPath)) add('Inventory structure', inventoryFile, `Duplicate dataset index entry for ${expectedPath}.`);
  inventoryDatasets.set(expectedPath, entry);
  if (entry.path !== `data/${expectedPath}`) {
    add('Inventory structure', inventoryFile, `Dataset index path "${entry.path}" should be "data/${expectedPath}".`);
  }
  if (!VERIFIED_SCHEMES.includes(entry.schemeId)) {
    add('Inventory structure', inventoryFile, `Dataset index entry for unsupported scheme "${String(entry.schemeId)}".`);
    continue;
  }
  datasetsByScheme.get(entry.schemeId)!.push(entry);
  const key = `${entry.schemeId}:${entry.branchId}`;
  const ps = programmeSchemeIndex.get(key);
  if (!ps) {
    add('Inventory structure', inventoryFile, `Dataset index entry ${expectedPath} has no programme-scheme in the inventory.`);
  } else {
    if (ps.scheme.verificationStatus !== 'verified') {
      add('Inventory structure', inventoryFile, `Dataset index entry ${expectedPath} belongs to a programme-scheme that is not verified.`);
    }
    if (!ps.scheme.availableSemesters.includes(entry.semester)) {
      add('Inventory structure', inventoryFile, `Dataset index entry ${expectedPath}: semester missing from availableSemesters.`);
    }
  }
  pass('Inventory structure', inventoryFile);
}

// Every verified programme-scheme semester must be represented in the dataset index.
for (const [key, ps] of programmeSchemeIndex.entries()) {
  if (VERIFIED_SCHEMES.includes(ps.scheme.id) && ps.scheme.verificationStatus === 'verified') {
    for (const sem of ps.scheme.availableSemesters) {
      const entry = inventoryDatasets.get(`${ps.scheme.id}/${key.split(':')[1]}/sem-${sem}.json`);
      if (!entry) add('Inventory structure', inventoryFile, `${key}: availableSemester ${sem} has no dataset index entry.`);
      else pass('Inventory structure', inventoryFile);
    }
  }
}

// Stats reconciliation against programmes.
const computedStats = {
  identifiedProgrammeListings: inventory.programmes.length,
  verifiedDatasets: inventory.meta.datasets.length,
  verifiedProgrammeSchemes: [...programmeSchemeIndex.values()].filter((v) => v.scheme.verificationStatus === 'verified').length,
  pendingProgrammeSchemes: [...programmeSchemeIndex.values()].filter((v) => v.scheme.verificationStatus !== 'verified').length,
  annualOnlyProgrammeSchemes: [...programmeSchemeIndex.values()].filter((v) => v.scheme.verificationStatus === 'not-available-semester').length,
};
for (const [statKey, computed] of Object.entries(computedStats)) {
  const declared = (inventory.meta.stats as unknown as Record<string, unknown>)[statKey];
  if (declared !== computed) add('Inventory structure', inventoryFile, `meta.stats.${statKey} is ${String(declared)} but inventory computes ${computed}.`);
  else pass('Inventory structure', inventoryFile);
}
for (const sid of SCHEMES) {
  const declared = inventory.meta.schemeCounts[sid];
  const computed = computedSchemeCounts[sid];
  if (!isRecord(declared)) {
    add('Inventory structure', inventoryFile, `meta.schemeCounts.${sid} is missing.`);
    continue;
  }
  for (const k of Object.keys(computed) as Array<keyof typeof computed>) {
    if (declared[k] !== computed[k]) {
      add('Inventory structure', inventoryFile, `meta.schemeCounts.${sid}.${k} is ${String(declared[k])} but inventory computes ${computed[k]}.`);
    } else pass('Inventory structure', inventoryFile);
  }
}
for (const [sid, list] of datasetsByScheme.entries()) {
  const sorted = [...list].sort((a, b) => a.branchId.localeCompare(b.branchId) || a.semester - b.semester);
  if (sorted.length !== list.length) add('Inventory structure', inventoryFile, `Semester datasets for ${sid} are not unique.`);
}

// ---------------------------------------------------------------------------
// Check: source registry index
// ---------------------------------------------------------------------------
const registryFile = 'research/source-registry.json';
const registryVerified = new Map<string, SourceRegistry['sources'][number]>();
const registryOther = new Set<string>();
for (const entry of registry.sources ?? []) {
  if (entry.status === 'verified') {
    if (typeof entry.semester !== 'number' || typeof entry.file !== 'string') {
      add('Source registry', registryFile, `Verified registry entry for ${entry.schemeId}/${entry.programmeCode} is missing semester or file.`);
      continue;
    }
    const rel = entry.file.replace(/^public\//, '').replace(/^data\//, '');
    if (registryVerified.has(rel)) add('Source registry', registryFile, `Duplicate verified registry entry for ${rel}.`);
    registryVerified.set(rel, entry);
  } else {
    registryOther.add(`${entry.schemeId}:${entry.programmeCode}`);
  }
}
for (const [key, ps] of programmeSchemeIndex.entries()) {
  if (ps.scheme.verificationStatus !== 'verified') {
    const regKey = `${ps.scheme.id}:${ps.programmeCode}`;
    if (!registryOther.has(regKey)) add('Source registry', registryFile, `Pending programme-scheme ${key} (${regKey}) has no source-registry record.`);
    else pass('Source registry', registryFile);
  }
}

// ---------------------------------------------------------------------------
// Check: every dataset file
// ---------------------------------------------------------------------------
const onDisk = listJsonFiles(DATA_DIR);
const diskPaths = new Set(onDisk.map((f) => `data/${f}`));
for (const diskPath of diskPaths) {
  if (!inventoryDatasets.has(diskPath.replace(/^data\//, ''))) {
    add('Dataset files match index', diskPath, 'File exists in public/data but is not listed in the inventory dataset index.');
  }
}
for (const indexedPath of inventoryDatasets.keys()) {
  if (!diskPaths.has(`data/${indexedPath}`)) add('Dataset files match index', `public/data/${indexedPath}`, 'Indexed dataset file is missing from public/data.');
  else pass('Dataset files match index', `public/data/${indexedPath}`);
}

interface LoadedDataset {
  path: string;
  dataset: SemesterDataset;
  entry: DatasetIndexEntry;
}

const loaded: LoadedDataset[] = [];
const totals = {
  subjectRows: 0,
  compulsory: 0,
  electiveOptions: 0,
  electiveGroups: 0,
  chooseOneFromManyLabels: 0,
  datasetsWithElectives: 0,
  officialTotalReconciled: 0,
};

for (const [relPath, entry] of inventoryDatasets.entries()) {
  const absPath = path.join(DATA_DIR, relPath);
  const fileLabel = `public/data/${relPath}`;
  if (!fs.existsSync(absPath)) continue;
  let raw: unknown;
  try {
    raw = JSON.parse(fs.readFileSync(absPath, 'utf8'));
  } catch (err) {
    add('JSON parses', fileLabel, `Invalid JSON: ${(err as Error).message}`);
    continue;
  }
  pass('JSON parses', fileLabel);

  if (validateSchema(raw)) pass('JSON Schema', fileLabel);
  else {
    for (const e of validateSchema.errors ?? []) {
      add('JSON Schema', fileLabel, `${e.instancePath || '$'} ${e.message ?? 'is invalid'}`);
    }
  }

  const logical = validateSemesterDataset(raw);
  if (logical.valid && logical.issues.length === 0) pass('Logical & arithmetic invariants', fileLabel);
  else {
    for (const i of logical.issues) add('Logical & arithmetic invariants', fileLabel, `${i.path} [${i.code}] ${i.message}`);
  }
  if (!logical.valid) continue;

  const ds = raw as SemesterDataset;
  loaded.push({ path: relPath, dataset: ds, entry });

  // Index consistency
  if (
    ds.schemeId === entry.schemeId &&
    ds.branchId === entry.branchId &&
    ds.semester === entry.semester &&
    ds.branch === entry.branch &&
    ds.branchCode === entry.branchCode &&
    ds.totalMaximumMarks === entry.totalMaximumMarks &&
    ds.totalCredits === entry.totalCredits
  ) {
    pass('Index metadata consistency', fileLabel);
  } else {
    add('Index metadata consistency', fileLabel, 'Dataset metadata does not match its inventory index entry.');
  }
  const subjectRows = ds.subjects.length + ds.electiveGroups.reduce((s, g) => s + g.options.length, 0);
  const optionRows = ds.electiveGroups.reduce((s, g) => s + g.options.length, 0);
  if (subjectRows === entry.subjects && ds.subjects.length === entry.compulsory && ds.electiveGroups.length === entry.electiveGroups) {
    pass('Index metadata consistency', fileLabel);
  } else {
    add('Index metadata consistency', fileLabel, `Subject counts differ: dataset has ${ds.subjects.length}+${optionRows}, index says ${entry.compulsory}+${entry.subjects - entry.compulsory}.`);
  }

  // Source registry consistency
  const regEntry = registryVerified.get(relPath);
  if (!regEntry) {
    add('Source registry', registryFile, `No verified source registry entry for ${relPath}.`);
  } else {
    const requestOk =
      entry &&
      regEntry.request &&
      regEntry.request.scheme === ds.source.request.scheme &&
      regEntry.request.course_code === ds.branchCode;
    const totalsOk =
      regEntry.officialTableTotal &&
      regEntry.officialTableTotal.credits === ds.officialTotals.credits &&
      regEntry.officialTableTotal.maximumMarks === ds.officialTotals.maximumMarks;
    const dateOk =
      regEntry.retrievedAt === ds.source.verifiedAt &&
      regEntry.retrievedAt === inventory.meta.generatedAt &&
      regEntry.retrievedAt === registry.meta.retrievedAt;
    if (requestOk && totalsOk && dateOk && regEntry.sourceDocument === ds.source.documentTitle) {
      pass('Source registry', registryFile);
    } else {
      add('Source registry', registryFile, `Registry entry for ${relPath} does not match the dataset source metadata or official totals.`);
    }
  }

  // Accumulate statistics
  totals.subjectRows += subjectRows;
  totals.compulsory += ds.subjects.length;
  totals.electiveOptions += optionRows;
  totals.electiveGroups += ds.electiveGroups.length;
  if (ds.electiveGroups.length > 0) totals.datasetsWithElectives += 1;
  for (const g of ds.electiveGroups) {
    if (/any\s*[-–]?\s*(three|two)/i.test(g.officialLabel) && g.choose === 1) totals.chooseOneFromManyLabels += 1;
  }
  if (ds.officialTotals.maximumMarks === ds.totalMaximumMarks && ds.officialTotals.credits === ds.totalCredits) totals.officialTotalReconciled += 1;
}

// Extra check: every verified source registry file exists and is indexed.
for (const [relPath] of registryVerified.entries()) {
  if (!inventoryDatasets.has(relPath.replace(/^data\//, ''))) {
    add('Source registry', registryFile, `Verified registry entry ${relPath} has no inventory dataset index entry.`);
  } else pass('Source registry', registryFile);
}

// Computed statistics must match the declared inventory stats.
const computedSubjectStats = {
  verifiedSubjectsIncludingElectiveOptions: totals.subjectRows,
  verifiedCompulsorySubjects: totals.compulsory,
  verifiedElectiveOptions: totals.electiveOptions,
  verifiedElectiveGroups: totals.electiveGroups,
};
for (const [k, v] of Object.entries(computedSubjectStats)) {
  const declared = (inventory.meta.stats as unknown as Record<string, unknown>)[k];
  if (declared !== v) add('Inventory structure', inventoryFile, `meta.stats.${k} is ${String(declared)} but datasets total ${v}.`);
  else pass('Inventory structure', inventoryFile);
}

// ---------------------------------------------------------------------------
// Additional inventory coherence: schemes array matches scheme entries used
// ---------------------------------------------------------------------------
const schemeInfo = new Map(inventory.schemes.map((s) => [s.id, s]));
for (const p of inventory.programmes) {
  for (const sc of p.schemes) {
    const info = schemeInfo.get(sc.id);
    if (!info) continue;
    if (sc.name !== info.name) add('Inventory structure', inventoryFile, `Programme ${p.programCode}: scheme name "${sc.name}" does not match "${info.name}".`);
    else pass('Inventory structure', inventoryFile);
  }
}

// ---------------------------------------------------------------------------
// Report
// ---------------------------------------------------------------------------
const errorCount = problems.length;
const status = errorCount === 0 ? 'PASS' : 'FAIL';
const stats = inventory.meta.stats;
const snapshot = stats.retrievedAt;

function table(headers: string[], rows: string[][]): string {
  return [
    `| ${headers.join(' | ')} |`,
    `| ${headers.map(() => '---').join(' | ')} |`,
    ...rows.map((r) => `| ${r.join(' | ')} |`),
  ].join('\n');
}

function officialQuirks(): string[] {
  const notes: string[] = [];
  for (const sid of VERIFIED_SCHEMES) {
    const list = datasetsByScheme.get(sid) ?? [];
    const schemeLabel = sid === 'k-scheme' ? 'K-Scheme' : 'F-Scheme';
    const small = list.filter((d) => d.compulsory < 4);
    if (small.length > 0) {
      const bySem = new Map<number, typeof small>();
      for (const d of small) {
        const arr = bySem.get(d.semester) ?? [];
        arr.push(d);
        bySem.set(d.semester, arr);
      }
      const groups = [...bySem.entries()]
        .sort((a, b) => a[0] - b[0])
        .map(([sem, arr]) => {
          const marks = [...new Set(arr.map((d) => `${d.totalMaximumMarks} marks / ${d.totalCredits} credits`))].join(', ');
          return `Sem ${sem}: ${arr.length} table(s), e.g. ${arr[0].branchCode} with ${arr[0].compulsory} compulsory subject(s), ${marks}`;
        })
        .join('; ');
      notes.push(
        `${schemeLabel}: ${small.length} official table(s) list fewer than 4 compulsory subjects (${groups}). They are preserved exactly as published and never padded.`,
      );
    }
    if (sid === 'k-scheme') {
      const odd = loaded.filter((l) => l.dataset.schemeId === 'k-scheme' && l.dataset.totalCredits !== 20);
      if (odd.length > 0) {
        notes.push(
          `K-Scheme tables whose official credits differ from the usual 20: ${odd
            .map((l) => `${l.dataset.branchCode} Sem ${l.dataset.semester} (${l.dataset.totalCredits} credits, ${l.dataset.totalMaximumMarks} marks)`)
            .join('; ')}. Preserved as printed in the official Total row.`,
        );
      }
    }
    // Report programmes with non-standard availability once.
    const availability = new Map<string, number[]>();
    for (const d of list) {
      const ps = programmeSchemeIndex.get(`${sid}:${d.branchId}`);
      if (ps) availability.set(`${d.branchCode} (${d.branch})`, ps.scheme.availableSemesters);
    }
    for (const [name, sems] of availability) {
      const standard = sid === 'k-scheme' ? '1,2,3,4,5,6' : '3,4,5,6,7,8';
      const typical = sid === 'k-scheme' ? 'Semesters 1–6' : 'Semesters 3–8';
      if (sems.join(',') !== standard) {
        notes.push(`${schemeLabel}: ${name} officially publishes semesters [${sems.join(', ')}] instead of the typical ${typical}; only officially published semesters are listed.`);
      }
    }
  }
  const annual = [...programmeSchemeIndex.values()].filter((v) => v.scheme.verificationStatus === 'not-available-semester');
  if (annual.length > 0) {
    notes.push(
      `Annual-pattern curricula recorded as not-available-semester: ${annual
        .map((v) => `${v.scheme.id} ${v.programmeCode} (${v.programmeName})`)
        .join('; ')}.`,
    );
  }
  const pendingByScheme = new Map<string, number>();
  for (const v of programmeSchemeIndex.values()) {
    if (v.scheme.verificationStatus === 'needs-verification') pendingByScheme.set(v.scheme.id, (pendingByScheme.get(v.scheme.id) ?? 0) + 1);
  }
  notes.push(
    `Inventoried but not published pending verification: ${[...pendingByScheme.entries()].map(([sid, n]) => `${sid}: ${n} programme(s)`).join('; ')}. Official source tables are scanned image PDFs; no OCR or inferred values are used.`,
  );
  if (totals.chooseOneFromManyLabels > 0) {
    notes.push(
      `${totals.chooseOneFromManyLabels} elective group(s) carry an official label saying "Any - Three" or "Any - Two"; every one of them is counted as choose-one because the official table Total row reconciles only when one option is counted (${totals.officialTotalReconciled}/${loaded.length} tables reconciled).`,
    );
  }
  notes.push(
    'Multi-line official rows (e.g. Basic Science / Applied Science Physics + Chemistry maxima and minima) were summed per the official subject page and scheme Total row; component maxima therefore equal the published aggregated maxima.',
  );
  return notes;
}

const report: string[] = [];
report.push('# MSBTE Marks Calculator — Data Validation Report');
report.push('');
report.push(`**Result: ${status}** — ${loaded.length} of ${inventoryDatasets.size} indexed datasets loaded; ${totals.subjectRows} subject rows (including elective options) validated.`);
report.push('');
report.push(`- Official data snapshot / retrieval date: **${snapshot}**`);
report.push(`- Validator: \`scripts/validate-data.ts\` (\`npm run validate-data\`) with JSON Schema draft 2020-12 via Ajv plus dependency-free logical checks in \`src/lib/validation.ts\``);
report.push(`- Checks performed: **${[...checks.values()].reduce((a, b) => a + b, 0)}** individual assertions; failures: **${errorCount}**`);
report.push(`- Primary official source: ${inventory.meta.primarySource}`);
report.push(`- Scheme table endpoint: ${inventory.meta.schemeApi}`);
report.push('');
report.push('## 1. Coverage summary');
report.push('');
report.push(
  table(
    ['Scheme', 'Official programme listings', 'Verified programmes', 'Pending / annual-only', 'Published semester datasets', 'Status'],
    SCHEMES.map((sid) => {
      const c = inventory.meta.schemeCounts[sid];
      const statusText = sid === 'i-scheme' || sid === 'j-scheme' ? 'Not published — scanned PDFs need verification' : c.annualOnly > 0 ? `Verified where semester-based; ${c.annualOnly} annual-pattern` : 'Verified';
      return [inventory.schemes.find((s) => s.id === sid)?.name ?? sid, String(c.programmes), String(c.verifiedProgrammes), String(c.pendingProgrammes), String(c.datasets), statusText];
    }),
  ),
);
report.push('');
report.push(`Totals: **${stats.identifiedProgrammeListings}** official programme-scheme listings identified; **${stats.verifiedProgrammeSchemes}** verified semester-based programme-schemes; **${stats.pendingProgrammeSchemes}** pending programme-schemes (including **${stats.annualOnlyProgrammeSchemes}** annual-pattern curricula recorded as \`not-available-semester\`); **${stats.verifiedDatasets}** semester datasets; **${stats.verifiedSubjectsIncludingElectiveOptions}** subject rows including elective options (**${stats.verifiedCompulsorySubjects}** compulsory + **${stats.verifiedElectiveOptions}** elective options in **${stats.verifiedElectiveGroups}** groups).`);
report.push('');
report.push('## 2. Checks performed');
report.push('');
report.push(
  table(
    ['Check', 'Assertions passed', 'Failures'],
    [
      ['Inventory copies identical (`research/` and `src/data/`)', String(checks.get('Inventory copies identical') ?? 0), String(problems.filter((p) => p.check === 'Inventory copies identical').length)],
      ['Result-rules configuration (indicative thresholds, ascending, disclaimer)', String(checks.get('Result-rules config') ?? 0), String(problems.filter((p) => p.check === 'Result-rules config').length)],
      ['Inventory structure, counts and stats reconciliation', String(checks.get('Inventory structure') ?? 0), String(problems.filter((p) => p.check === 'Inventory structure').length)],
      ['Dataset files match inventory index (no orphans, no missing files)', String(checks.get('Dataset files match index') ?? 0), String(problems.filter((p) => p.check === 'Dataset files match index').length)],
      ['Dataset JSON parses', String(checks.get('JSON parses') ?? 0), String(problems.filter((p) => p.check === 'JSON parses').length)],
      ['JSON Schema (draft 2020-12)', String(checks.get('JSON Schema') ?? 0), String(problems.filter((p) => p.check === 'JSON Schema').length)],
      ['Logical & arithmetic invariants', String(checks.get('Logical & arithmetic invariants') ?? 0), String(problems.filter((p) => p.check === 'Logical & arithmetic invariants').length)],
      ['Index metadata consistency (IDs, totals, subject counts)', String(checks.get('Index metadata consistency') ?? 0), String(problems.filter((p) => p.check === 'Index metadata consistency').length)],
      ['Source registry (all verified datasets traced; pending schemes recorded)', String(checks.get('Source registry') ?? 0), String(problems.filter((p) => p.check === 'Source registry').length)],
    ],
  ),
);
report.push('');
report.push('### Invariants enforced for every dataset');
report.push('');
report.push('- Dataset id is `<schemeId>:<branchId>:sem-<semester>` and matches the inventory index entry and file path.');
report.push('- Every subject has ≥1 assessment component; component maxima sum exactly to the subject `totalMaximumMarks`.');
report.push('- Every subject has official pass rules: theory subjects carry exactly one aggregate theory minimum covering FA-TH + SA-TH; non-theory subjects carry none; each component with a printed minimum (FA-PR, SA-PR, SLA) carries exactly one matching `component_min` rule, and vice versa.');
report.push('- Elective groups select exactly one option; all options within a group share the same credits and maximum marks; subject ids/codes are unique across compulsory subjects and all elective options.');
report.push('- Semester credits and maximum marks recomputed from compulsory subjects + one option per elective group equal the dataset totals and the official Total row (`officialTotals`).');
report.push('- Source metadata is present and marked verified, with the official scheme API request matching scheme and course code; the source registry points to the same file, totals and retrieval date.');
report.push('- No unexpected JSON file exists under `public/data/`.');
report.push('');
report.push('## 3. Dataset profile');
report.push('');
report.push(
  table(
    ['Metric', 'Value'],
    [
      ['Verified semester datasets', String(loaded.length)],
      ['Datasets with at least one elective group', String(totals.datasetsWithElectives)],
      ['Datasets whose computed totals equal the official Total row', `${totals.officialTotalReconciled} / ${loaded.length}`],
      ['Subject rows including elective options', String(totals.subjectRows)],
      ['Compulsory subjects', String(totals.compulsory)],
      ['Elective options', String(totals.electiveOptions)],
      ['Elective groups (all choose = 1)', String(totals.electiveGroups)],
      ['Elective groups with official "Any - Two/Three" wording reconciled as choose-one', String(totals.chooseOneFromManyLabels)],
    ],
  ),
);
report.push('');
report.push('## 4. Official-source quirks and scope notes (recorded, not normalised)');
report.push('');
for (const n of officialQuirks()) report.push(`- ${n}`);
report.push('');
report.push('## 5. Publishing policy for unverified schemes');
report.push('');
report.push('- **I-Scheme (AICTE programmes):** all programme listings and official semester subject lists are inventoried (52 programmes), but the linked scheme tables are scanned image PDFs. Assessment components, credits and passing minima were not independently verified, so **no calculator data is published**.');
report.push('- **J-Scheme (Pharmacy, PH):** the official curriculum is a 99-page scanned PDF. The programme is inventoried as `needs-verification`; **no calculator data is published**.');
report.push('- **Annual-pattern K/F programmes (MS, MZ, PMS):** recorded with `not-available-semester` and their official annual tables counted; they are not represented as semesters and have no calculator.');
report.push('- Official subject titles, codes, abbreviations, credits and maxima are preserved exactly as printed (display-only spelling clean-up is limited to programme names; `officialName` keeps the raw text).');
report.push('');
report.push('## 6. Failures');
report.push('');
if (errorCount === 0) {
  report.push('None. All schema, logical, arithmetic, inventory and source-registry checks passed.');
} else {
  report.push(table(['Check', 'File', 'Message'], problems.slice(0, 200).map((p) => [p.check, `\`${p.file}\``, p.message.replace(/\|/g, '\\|')])));
  if (problems.length > 200) report.push(`\n…and ${problems.length - 200} more failures.`);
}
report.push('');
report.push('## 7. Reproduce');
report.push('');
report.push('```bash');
report.push('npm run validate-data   # validates datasets, inventory, registry, rules and rewrites this report');
report.push('npm test                # unit tests for calculator engine and validation');
report.push('```');
report.push('');
report.push('Raw official HTML tables, programme listings and sample PDFs are archived under `research/raw/`. The generator is `research/build_datasets.py`.');
report.push('');

fs.mkdirSync(path.dirname(REPORT_PATH), { recursive: true });
fs.writeFileSync(REPORT_PATH, report.join('\n'), 'utf8');

console.log(`Data validation: ${status}`);
console.log(`  datasets validated: ${loaded.length}/${inventoryDatasets.size}`);
console.log(`  subject rows: ${totals.subjectRows} (compulsory ${totals.compulsory}, elective options ${totals.electiveOptions}, groups ${totals.electiveGroups})`);
console.log(`  assertions passed: ${[...checks.values()].reduce((a, b) => a + b, 0)}; failures: ${errorCount}`);
console.log(`  report: research/DATA-VALIDATION-REPORT.md`);
if (errorCount > 0) {
  for (const p of problems.slice(0, 40)) console.error(`  ✗ [${p.check}] ${p.file}: ${p.message}`);
  if (problems.length > 40) console.error(`  …and ${problems.length - 40} more`);
  process.exit(1);
}
