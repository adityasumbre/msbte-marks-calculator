/**
 * Core curriculum data types for the MSBTE Marks Calculator.
 *
 * Every published dataset is generated from an official MSBTE scheme table by
 * `research/build_datasets.py` and validated against `schemas/semester.schema.json`.
 */

export type SchemeId = 'k-scheme' | 'f-scheme' | 'i-scheme' | 'j-scheme';

export type VerificationStatus =
  | 'verified'
  | 'needs-verification'
  | 'not-available-semester'
  | 'officially-unpublished';

export type ComponentKey = 'FA-TH' | 'SA-TH' | 'FA-PR' | 'SA-PR' | 'SLA';

export interface ComponentDefinition {
  /** Stable lowercase identifier, e.g. `fa-th`. */
  id: string;
  /** Official component key used by pass rules and marks state, e.g. `FA-TH`. */
  key: ComponentKey;
  /** Official English label from the scheme. */
  label: string;
  /** Component maximum marks as printed in the official scheme. */
  max: number;
  /** Component-level minimum when the official scheme prescribes a separate minimum. */
  min: number | null;
  contributesToTotal: boolean;
  /** True when a separate minimum applies to this component (FA-PR, SA-PR, SLA). */
  separatePassingRequired: boolean;
  allowDecimal: boolean;
}

export interface AggregateMinRule {
  id: string;
  type: 'aggregate_min';
  label: string;
  components: ComponentKey[];
  min: number;
}

export interface ComponentMinRule {
  id: string;
  type: 'component_min';
  label: string;
  components: ComponentKey[];
  min: number;
}

export type PassRule = AggregateMinRule | ComponentMinRule;

export interface Subject {
  /** Lowercase official course code, unique within a semester dataset. */
  id: string;
  title: string;
  abbr: string;
  code: string;
  /** Official course type code such as DSC, AEC, SEC, DSE, VEC, INP, GE. */
  type: string;
  credits: number;
  totalMaximumMarks: number;
  components: ComponentDefinition[];
  passRules: PassRule[];
  source: SubjectSource;
}

export interface SubjectSource {
  documentTitle: string;
  documentUrl: string;
  locator: string;
  pages: number[];
  verificationMethod?: string;
  verified: boolean;
  retrievedAt?: string;
}

export interface ElectiveGroup {
  id: string;
  /** Canonical display label, e.g. `Elective 1`. */
  label: string;
  /** Raw official group label, preserved for traceability (e.g. `Elective (Any - Three )`). */
  officialLabel: string;
  /** Verified as 1 for every MSBTE K/F elective group: official totals count one option. */
  choose: number;
  options: Subject[];
}

export interface OfficialTotals {
  credits: number;
  maximumMarks: number;
}

export interface SourceMetadata {
  documentTitle: string;
  documentUrl: string;
  portalUrl: string;
  request: { scheme: string; course_code: string };
  locator: string;
  pages: number[];
  verified: boolean;
  verifiedAt?: string;
  verificationNote?: string;
}

export interface SemesterDataset {
  id: string;
  schemeId: SchemeId;
  scheme: string;
  schemeShortName: string;
  branchId: string;
  branch: string;
  branchCode: string;
  programmeOfficialName: string;
  semester: number;
  semesterLabel: string;
  pattern: 'semester';
  academicYear: string;
  status: 'complete';
  issues: string[];
  totalCredits: number;
  totalMaximumMarks: number;
  officialTotals: OfficialTotals;
  source: SourceMetadata;
  subjects: Subject[];
  electiveGroups: ElectiveGroup[];
}

export interface SchemeInfo {
  id: SchemeId;
  name: string;
  shortName: string;
  fullName: string;
  sourceScheme: string;
  applicableAdmissionYears: string[];
  admissionYearNote: string;
  status: 'verified' | 'needs-verification';
  sourceUrl: string;
}

export interface ProgrammeScheme {
  id: SchemeId;
  name: string;
  programmeCode: string;
  applicableAdmissionYears: string[];
  availableSemesters: number[];
  verificationStatus: VerificationStatus;
  academicYear?: string;
  datasetCount?: number;
  sourceUrl: string;
  pattern?: 'semester' | 'annual';
  reason?: string;
  officialSubjectListingsFound?: number;
}

export interface Programme {
  /** Slug-like identifier, unique within a scheme (not globally: K and F share names). */
  id: string;
  name: string;
  officialName: string;
  abbreviation: string;
  programCode: string;
  category: string;
  schemes: ProgrammeScheme[];
}

export interface DatasetIndexEntry {
  schemeId: SchemeId;
  branchId: string;
  semester: number;
  branch: string;
  branchCode: string;
  totalMaximumMarks: number;
  totalCredits: number;
  subjects: number;
  compulsory: number;
  electiveGroups: number;
  path: string;
}

export interface SchemeCounts {
  programmes: number;
  verifiedProgrammes: number;
  pendingProgrammes: number;
  datasets: number;
  annualOnly: number;
}

export interface InventoryStats {
  identifiedProgrammeListings: number;
  schemes: number;
  verifiedDatasets: number;
  verifiedSubjectsIncludingElectiveOptions: number;
  verifiedCompulsorySubjects: number;
  verifiedElectiveOptions: number;
  verifiedElectiveGroups: number;
  pendingProgrammeSchemes: number;
  verifiedProgrammeSchemes: number;
  annualOnlyProgrammeSchemes: number;
  retrievedAt: string;
}

export interface InventoryMeta {
  project: string;
  generatedAt: string;
  primarySource: string;
  schemeApi: string;
  scopeNote: string;
  statusVocabulary: Record<VerificationStatus, string>;
  stats: InventoryStats;
  schemeCounts: Record<SchemeId, SchemeCounts>;
  datasets: DatasetIndexEntry[];
}

export interface Inventory {
  meta: InventoryMeta;
  schemes: SchemeInfo[];
  programmes: Programme[];
}

export interface SourceRegistryEntry {
  schemeId: SchemeId;
  programmeCode: string;
  programme: string;
  semester?: number;
  status: 'verified' | 'not-available-semester' | 'needs-verification';
  sourceDocument?: string;
  sourceUrl: string;
  request?: { scheme: string; course_code: string };
  locator?: string;
  pages?: number[];
  retrievedAt?: string;
  file?: string;
  officialTableTotal?: OfficialTotals;
  note?: string;
  availableSemesters?: number[];
  officialSubjectListingsFound?: number;
  rawTables?: Array<{ label: string; subjectRows: number }>;
}

export interface SourceRegistry {
  meta: { retrievedAt: string; primarySource: string; schemeApi: string; note: string };
  sources: SourceRegistryEntry[];
}
