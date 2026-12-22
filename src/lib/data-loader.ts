/**
 * Client-side access to the bundled programme inventory and the static,
 * verified semester datasets under /public/data. Datasets are fetched lazily,
 * validated at runtime and cached in memory.
 */
import inventoryJson from '@/data/inventory.json';
import type {
  DatasetIndexEntry,
  Inventory,
  Programme,
  ProgrammeScheme,
  SchemeId,
  SchemeInfo,
  SemesterDataset,
} from '@/types/curriculum';
import { summarizeIssues, validateSemesterDataset } from './validation';

export const inventory = inventoryJson as unknown as Inventory;

/**
 * Schemes currently offered in the website UI. Only K-Scheme and F-Scheme are
 * published; I-Scheme and J-Scheme remain inventoried in the research data but
 * are intentionally hidden from selection and from all public pages.
 */
export const ACTIVE_SCHEME_IDS: readonly SchemeId[] = ['k-scheme', 'f-scheme'];

export type DataLoadErrorCode = 'not-found' | 'network' | 'invalid';

export class DataLoadError extends Error {
  readonly code: DataLoadErrorCode;

  constructor(code: DataLoadErrorCode, message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = 'DataLoadError';
    this.code = code;
  }
}

export function getSchemeInfo(schemeId: string): SchemeInfo | undefined {
  return inventory.schemes.find((s) => s.id === schemeId);
}

/* -------------------------------------------------------------------------- */
/* Precomputed lookup indexes (built once at module load)                      */
/* -------------------------------------------------------------------------- */

const datasetKey = (schemeId: string, branchId: string, semester: number): string =>
  `${schemeId}:${branchId}:${semester}`;

const branchKey = (schemeId: string, branchId: string): string => `${schemeId}:${branchId}`;

const datasetByKey = new Map<string, DatasetIndexEntry>();
const entriesByBranch = new Map<string, DatasetIndexEntry[]>();
const datasetsByScheme: Record<SchemeId, DatasetIndexEntry[]> = {
  'k-scheme': [],
  'f-scheme': [],
  'i-scheme': [],
  'j-scheme': [],
};

for (const entry of inventory.meta.datasets) {
  datasetByKey.set(datasetKey(entry.schemeId, entry.branchId, entry.semester), entry);
  const bKey = branchKey(entry.schemeId, entry.branchId);
  const list = entriesByBranch.get(bKey);
  if (list) list.push(entry);
  else entriesByBranch.set(bKey, [entry]);
  datasetsByScheme[entry.schemeId].push(entry);
}
for (const list of entriesByBranch.values()) {
  list.sort((a, b) => a.semester - b.semester);
}

const programmeSchemeByKey = new Map<string, { programme: Programme; scheme: ProgrammeScheme }>();
const programmesByScheme: Record<SchemeId, Programme[]> = {
  'k-scheme': [],
  'f-scheme': [],
  'i-scheme': [],
  'j-scheme': [],
};
for (const programme of inventory.programmes) {
  for (const scheme of programme.schemes) {
    programmeSchemeByKey.set(branchKey(scheme.id, programme.id), { programme, scheme });
    programmesByScheme[scheme.id].push(programme);
  }
}

export function findProgrammeScheme(
  schemeId: string,
  branchId: string,
): { programme: Programme; scheme: ProgrammeScheme } | undefined {
  return programmeSchemeByKey.get(branchKey(schemeId, branchId));
}

export function getDatasetEntry(
  schemeId: string,
  branchId: string,
  semester: number,
): DatasetIndexEntry | undefined {
  return datasetByKey.get(datasetKey(schemeId, branchId, semester));
}

/** Verified semester entries for a programme, ordered by semester number. */
export function getSemesterEntries(schemeId: string, branchId: string): DatasetIndexEntry[] {
  return entriesByBranch.get(branchKey(schemeId, branchId)) ?? [];
}

export function getDatasetsByScheme(): Record<SchemeId, DatasetIndexEntry[]> {
  return {
    'k-scheme': [...datasetsByScheme['k-scheme']],
    'f-scheme': [...datasetsByScheme['f-scheme']],
    'i-scheme': [...datasetsByScheme['i-scheme']],
    'j-scheme': [...datasetsByScheme['j-scheme']],
  };
}

export function getProgrammesForScheme(schemeId: SchemeId): Programme[] {
  return programmesByScheme[schemeId];
}

export function getSchemeProgrammeEntry(
  schemeId: SchemeId,
  programme: Programme,
): ProgrammeScheme | undefined {
  return programme.schemes.find((s) => s.id === schemeId);
}

export interface CoverageStats {
  schemes: number;
  activeSchemes: number;
  programmes: number;
  semesterDatasets: number;
  subjectsIncludingElectives: number;
  snapshot: string;
}

let cachedCoverage: CoverageStats | null = null;

/** Aggregate dataset coverage, derived directly from the verified inventory. */
export function getCoverageStats(): CoverageStats {
  if (cachedCoverage) return cachedCoverage;
  const stats = inventory.meta.stats;
  cachedCoverage = {
    schemes: inventory.schemes.length,
    activeSchemes: ACTIVE_SCHEME_IDS.length,
    programmes: stats.verifiedProgrammeSchemes,
    semesterDatasets: stats.verifiedDatasets,
    subjectsIncludingElectives: stats.verifiedSubjectsIncludingElectiveOptions,
    snapshot: stats.retrievedAt,
  };
  return cachedCoverage;
}

/** Public URL for a dataset file (root-relative, compatible with static export). */
export function datasetUrl(entry: Pick<DatasetIndexEntry, 'path'>): string {
  const clean = entry.path.replace(/^\/+/, '');
  return `/${clean.startsWith('data/') ? clean : `data/${clean}`}`;
}

export function calculatorPath(schemeId: string, branchId: string, semester: number): string {
  return `/calculator/${schemeId}/${branchId}/semester-${semester}/`;
}

export function aggregatePath(schemeId: string, branchId: string): string {
  return `/aggregate/${schemeId}/${branchId}/`;
}

const datasetCache = new Map<string, Promise<SemesterDataset>>();

export function clearDatasetCache(): void {
  datasetCache.clear();
}

export interface LoadSemesterOptions {
  fetchImpl?: typeof fetch;
  /** Bypass the in-memory cache (used by tests). */
  noCache?: boolean;
}

/**
 * Fetch and validate a semester dataset. Rejects with DataLoadError on network,
 * HTTP, JSON or validation failures. Failed loads are not cached.
 */
export function loadSemesterDataset(
  schemeId: string,
  branchId: string,
  semester: number,
  options: LoadSemesterOptions = {},
): Promise<SemesterDataset> {
  const entry = getDatasetEntry(schemeId, branchId, semester);
  if (!entry) {
    return Promise.reject(new DataLoadError('not-found', `No verified dataset is published for ${schemeId}/${branchId}/semester-${semester}.`));
  }
  const key = entry.path;
  if (!options.noCache && datasetCache.has(key)) return datasetCache.get(key) as Promise<SemesterDataset>;

  const fetchImpl = options.fetchImpl ?? fetch;
  const promise = (async () => {
    let response: Response;
    try {
      response = await fetchImpl(datasetUrl(entry), { cache: 'force-cache' });
    } catch (err) {
      throw new DataLoadError('network', `Could not load the curriculum dataset (${entry.path}). Check your connection and try again.`, { cause: err });
    }
    if (!response.ok) {
      throw new DataLoadError('network', `Could not load the curriculum dataset (${entry.path}); the server returned ${response.status}.`);
    }
    let raw: unknown;
    try {
      raw = await response.json();
    } catch (err) {
      throw new DataLoadError('invalid', `The curriculum dataset (${entry.path}) is not valid JSON.`, { cause: err });
    }
    const result = validateSemesterDataset(raw);
    if (!result.valid) {
      throw new DataLoadError('invalid', `The curriculum dataset (${entry.path}) failed validation: ${summarizeIssues(result.issues)}`);
    }
    return raw as SemesterDataset;
  })();

  if (!options.noCache) {
    datasetCache.set(key, promise);
    promise.catch(() => {
      datasetCache.delete(key);
    });
  }
  return promise;
}
