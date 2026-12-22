import type {
  ComponentDefinition,
  ComponentKey,
  ElectiveGroup,
  PassRule,
  SemesterDataset,
  Subject,
} from '@/types/curriculum';

export type IssueSeverity = 'error' | 'warning';

export interface ValidationIssue {
  /** JSON-pointer-like path to the failing value, e.g. `subjects[2].passRules[0].min`. */
  path: string;
  code: string;
  message: string;
  severity: IssueSeverity;
}

export interface ValidationResult {
  valid: boolean;
  issues: ValidationIssue[];
}

const COMPONENT_KEYS: readonly ComponentKey[] = ['FA-TH', 'SA-TH', 'FA-PR', 'SA-PR', 'SLA'];
const THEORY_KEYS: readonly ComponentKey[] = ['FA-TH', 'SA-TH'];
const SCHEME_SHORT: Record<string, string> = { 'k-scheme': 'K', 'f-scheme': 'F' };
const SCHEME_NAME: Record<string, string> = { 'k-scheme': 'K-Scheme', 'f-scheme': 'F-Scheme' };
const EPSILON = 1e-6;

const REQUIRED_DATASET_FIELDS = [
  'id', 'schemeId', 'scheme', 'schemeShortName', 'branchId', 'branch', 'branchCode',
  'programmeOfficialName', 'semester', 'semesterLabel', 'pattern', 'academicYear',
  'status', 'issues', 'totalCredits', 'totalMaximumMarks', 'officialTotals', 'source',
  'subjects', 'electiveGroups',
] as const;

const REQUIRED_SUBJECT_FIELDS = [
  'id', 'title', 'abbr', 'code', 'type', 'credits', 'totalMaximumMarks',
  'components', 'passRules', 'source',
] as const;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function close(a: number, b: number): boolean {
  return Math.abs(a - b) < EPSILON;
}

class IssueCollector {
  readonly issues: ValidationIssue[] = [];

  error(path: string, code: string, message: string): void {
    this.issues.push({ path, code, message, severity: 'error' });
  }

  warning(path: string, code: string, message: string): void {
    this.issues.push({ path, code, message, severity: 'warning' });
  }
}

function validateComponent(
  raw: unknown,
  path: string,
  issue: IssueCollector,
  seenKeys: Set<string>,
  seenIds: Set<string>,
): ComponentDefinition | null {
  if (!isRecord(raw)) {
    issue.error(path, 'COMPONENT_TYPE', 'Component must be an object.');
    return null;
  }
  const key = raw.key as ComponentKey;
  if (!COMPONENT_KEYS.includes(key)) {
    issue.error(`${path}.key`, 'COMPONENT_KEY', `Unknown component key "${String(raw.key)}".`);
    return null;
  }
  if (!seenKeys.has(key)) seenKeys.add(key);
  if (seenIds.has(String(raw.id))) {
    issue.error(`${path}.id`, 'COMPONENT_ID_DUPLICATE', `Duplicate component id "${String(raw.id)}".`);
  }
  seenIds.add(String(raw.id));
  if (raw.id !== key.toLowerCase()) {
    issue.error(`${path}.id`, 'COMPONENT_ID_MISMATCH', `Component id "${String(raw.id)}" should be "${key.toLowerCase()}".`);
  }
  if (typeof raw.label !== 'string' || raw.label.trim().length === 0) {
    issue.error(`${path}.label`, 'COMPONENT_LABEL', 'Component label is required.');
  }
  if (!isFiniteNumber(raw.max) || raw.max <= 0) {
    issue.error(`${path}.max`, 'COMPONENT_MAX', 'Component maximum must be a positive number.');
  }
  const max = isFiniteNumber(raw.max) ? raw.max : NaN;
  const min = raw.min;
  if (min !== null && (!isFiniteNumber(min) || min < 0)) {
    issue.error(`${path}.min`, 'COMPONENT_MIN', 'Component minimum must be null or a non-negative number.');
  }
  if (isFiniteNumber(min) && isFiniteNumber(max) && min > max) {
    issue.error(`${path}.min`, 'COMPONENT_MIN_EXCEEDS_MAX', `Minimum ${min} exceeds maximum ${max}.`);
  }
  if (raw.contributesToTotal !== true) {
    issue.error(`${path}.contributesToTotal`, 'COMPONENT_CONTRIBUTES', 'Every published component must contribute to the subject total.');
  }
  if (raw.allowDecimal !== false) {
    issue.error(`${path}.allowDecimal`, 'COMPONENT_DECIMAL', 'Only integer marks are supported (allowDecimal must be false).');
  }
  const hasMin = isFiniteNumber(min);
  if (raw.separatePassingRequired !== hasMin) {
    issue.error(
      `${path}.separatePassingRequired`,
      'COMPONENT_SEPARATE_FLAG',
      'separatePassingRequired must be true exactly when the official scheme prints a separate minimum.',
    );
  }
  if ((key === 'FA-TH' || key === 'SA-TH') && hasMin) {
    issue.error(
      `${path}.min`,
      'THEORY_SEPARATE_MIN',
      'Theory components use the aggregate theory minimum, not a separate component minimum.',
    );
  }
  return raw as unknown as ComponentDefinition;
}

function validatePassRules(
  raw: unknown,
  path: string,
  subjectPath: string,
  components: ComponentDefinition[],
  componentKeys: Set<ComponentKey>,
  issue: IssueCollector,
): void {
  if (!Array.isArray(raw) || raw.length === 0) {
    issue.error(path, 'PASS_RULES_MISSING', 'Every subject must have at least one official pass rule.');
    return;
  }
  const compByKey = new Map(components.map((c) => [c.key, c]));
  const seenRuleIds = new Set<string>();
  const aggregateRules: PassRule[] = [];
  const componentRules: PassRule[] = [];

  raw.forEach((r, i) => {
    const rp = `${path}[${i}]`;
    if (!isRecord(r)) {
      issue.error(rp, 'PASS_RULE_TYPE', 'Pass rule must be an object.');
      return;
    }
    if (typeof r.id !== 'string' || r.id.length === 0) {
      issue.error(`${rp}.id`, 'PASS_RULE_ID', 'Pass rule id is required.');
    } else if (seenRuleIds.has(r.id)) {
      issue.error(`${rp}.id`, 'PASS_RULE_ID_DUPLICATE', `Duplicate pass rule id "${r.id}" in ${subjectPath}.`);
    } else {
      seenRuleIds.add(r.id);
    }
    if (r.type !== 'aggregate_min' && r.type !== 'component_min') {
      issue.error(`${rp}.type`, 'PASS_RULE_KIND', `Unsupported pass rule type "${String(r.type)}".`);
      return;
    }
    if (typeof r.label !== 'string' || r.label.trim().length === 0) {
      issue.error(`${rp}.label`, 'PASS_RULE_LABEL', 'Pass rule label is required.');
    }
    const comps = r.components;
    if (!Array.isArray(comps) || comps.length === 0) {
      issue.error(`${rp}.components`, 'PASS_RULE_COMPONENTS', 'Pass rule must reference at least one component.');
      return;
    }
    if (new Set(comps).size !== comps.length) {
      issue.error(`${rp}.components`, 'PASS_RULE_COMPONENTS_DUPLICATE', 'Pass rule components must be unique.');
    }
    const missing = comps.filter((k) => !componentKeys.has(k as ComponentKey));
    if (missing.length > 0) {
      issue.error(`${rp}.components`, 'PASS_RULE_COMPONENT_MISSING', `Rule references missing component(s): ${missing.join(', ')}.`);
      return;
    }
    if (!isFiniteNumber(r.min) || r.min < 0) {
      issue.error(`${rp}.min`, 'PASS_RULE_MIN', 'Pass rule minimum must be a non-negative number.');
      return;
    }
    const maxAvailable = comps.reduce((sum, k) => sum + (compByKey.get(k as ComponentKey)?.max ?? 0), 0);
    if (r.min > maxAvailable) {
      issue.error(`${rp}.min`, 'PASS_RULE_MIN_EXCEEDS_MAX', `Rule minimum ${r.min} exceeds combined component maximum ${maxAvailable}.`);
    }
    if (r.type === 'aggregate_min') {
      aggregateRules.push(r as unknown as PassRule);
      if (r.min <= 0) {
        issue.error(`${rp}.min`, 'PASS_RULE_MIN_ZERO', 'Aggregate minimum must be greater than zero.');
      }
      for (const k of comps) {
        const c = compByKey.get(k as ComponentKey);
        if (c?.separatePassingRequired) {
          issue.error(`${rp}.components`, 'AGGREGATE_ON_SEPARATE', `Component ${k} requires a separate minimum and cannot be part of an aggregate theory rule.`);
        }
      }
    } else {
      componentRules.push(r as unknown as PassRule);
      if (comps.length !== 1) {
        issue.error(`${rp}.components`, 'COMPONENT_RULE_ARITY', 'A component_min rule must reference exactly one component.');
        return;
      }
      const c = compByKey.get(comps[0] as ComponentKey);
      if (c) {
        if (!c.separatePassingRequired || c.min === null) {
          issue.error(`${rp}.components`, 'COMPONENT_RULE_NO_MIN', `Component ${c.key} has no separate official minimum, so a component_min rule cannot apply.`);
        } else if (!close(c.min, r.min)) {
          issue.error(`${rp}.min`, 'COMPONENT_RULE_MIN_MISMATCH', `Rule minimum ${r.min} does not match component minimum ${c.min} for ${c.key}.`);
        }
      }
    }
  });

  // Official structure observed in every verified table:
  // - theory subjects carry exactly one aggregate rule covering all their theory components;
  // - non-theory subjects carry no aggregate rule;
  // - each component with a separate minimum carries exactly one component_min rule and vice versa.
  const theoryKeys = components
    .filter((c) => THEORY_KEYS.includes(c.key))
    .map((c) => c.key)
    .sort();
  if (theoryKeys.length > 0) {
    if (aggregateRules.length !== 1) {
      issue.error(path, 'THEORY_AGGREGATE_RULE_COUNT', `Theory subject must have exactly one aggregate theory minimum rule (found ${aggregateRules.length}).`);
    } else {
      const ruleKeys = [...aggregateRules[0].components].sort();
      if (ruleKeys.length !== theoryKeys.length || ruleKeys.some((k, i) => k !== theoryKeys[i])) {
        issue.error(`${path}`, 'THEORY_AGGREGATE_RULE_COVERAGE', `Aggregate rule must cover exactly the theory components (${theoryKeys.join(', ')}).`);
      }
    }
  } else if (aggregateRules.length > 0) {
    issue.error(path, 'AGGREGATE_RULE_WITHOUT_THEORY', 'Aggregate theory minimum rule present on a subject without theory components.');
  }

  const separateKeys = components.filter((c) => c.separatePassingRequired).map((c) => c.key).sort();
  const ruleKeys = componentRules.map((r) => r.components[0]).sort();
  if (separateKeys.length !== ruleKeys.length || separateKeys.some((k, i) => k !== ruleKeys[i])) {
    issue.error(
      path,
      'SEPARATE_MIN_RULES_MISMATCH',
      `Component minimum rules [${ruleKeys.join(', ')}] must match components with separate minima [${separateKeys.join(', ')}].`,
    );
  }
}

function validateSubject(
  raw: unknown,
  path: string,
  seenSubjectIds: Set<string>,
  seenSubjectCodes: Set<string>,
  issue: IssueCollector,
): Subject | null {
  if (!isRecord(raw)) {
    issue.error(path, 'SUBJECT_TYPE', 'Subject must be an object.');
    return null;
  }
  for (const field of REQUIRED_SUBJECT_FIELDS) {
    if (raw[field] === undefined) {
      issue.error(`${path}.${field}`, 'SUBJECT_FIELD_MISSING', `Missing required subject field "${field}".`);
    }
  }
  if (typeof raw.code !== 'string' || !/^[0-9]{6}$/.test(raw.code)) {
    issue.error(`${path}.code`, 'SUBJECT_CODE', 'Subject code must be a 6-digit official course code.');
  }
  if (typeof raw.id !== 'string' || raw.id !== String(raw.code).toLowerCase()) {
    issue.error(`${path}.id`, 'SUBJECT_ID', 'Subject id must be the lowercase course code.');
  }
  if (typeof raw.id === 'string') {
    if (seenSubjectIds.has(raw.id)) {
      issue.error(`${path}.id`, 'SUBJECT_ID_DUPLICATE', `Duplicate subject id "${raw.id}" in dataset.`);
    }
    seenSubjectIds.add(raw.id);
  }
  if (typeof raw.code === 'string') {
    if (seenSubjectCodes.has(raw.code)) {
      issue.error(`${path}.code`, 'SUBJECT_CODE_DUPLICATE', `Duplicate subject code "${raw.code}" in dataset.`);
    }
    seenSubjectCodes.add(raw.code);
  }
  if (typeof raw.title !== 'string' || raw.title.trim().length === 0) {
    issue.error(`${path}.title`, 'SUBJECT_TITLE', 'Subject title is required.');
  }
  if (typeof raw.abbr !== 'string' || raw.abbr.trim().length === 0) {
    issue.error(`${path}.abbr`, 'SUBJECT_ABBR', 'Subject abbreviation is required.');
  }
  if (typeof raw.type !== 'string' || !/^[A-Z]{2,5}$/.test(raw.type)) {
    issue.error(`${path}.type`, 'SUBJECT_TYPE_CODE', 'Subject type must be an uppercase official course type code.');
  }
  if (!isFiniteNumber(raw.credits) || raw.credits < 0) {
    issue.error(`${path}.credits`, 'SUBJECT_CREDITS', 'Subject credits must be a non-negative number.');
  }
  if (!isFiniteNumber(raw.totalMaximumMarks) || raw.totalMaximumMarks <= 0) {
    issue.error(`${path}.totalMaximumMarks`, 'SUBJECT_TOTAL', 'Subject total maximum marks must be positive.');
  }

  const components: ComponentDefinition[] = [];
  if (!Array.isArray(raw.components) || raw.components.length === 0) {
    issue.error(`${path}.components`, 'COMPONENTS_MISSING', 'Subject must have at least one assessment component.');
  } else {
    const seenKeys = new Set<string>();
    const seenIds = new Set<string>();
    raw.components.forEach((c, i) => {
      const comp = validateComponent(c, `${path}.components[${i}]`, issue, seenKeys, seenIds);
      if (comp) components.push(comp);
    });
  }
  const componentKeys = new Set(components.map((c) => c.key));
  if (components.length > 0 && isFiniteNumber(raw.totalMaximumMarks)) {
    const sum = components.filter((c) => c.contributesToTotal).reduce((s, c) => s + c.max, 0);
    if (!close(sum, raw.totalMaximumMarks)) {
      issue.error(
        `${path}.totalMaximumMarks`,
        'SUBJECT_TOTAL_MISMATCH',
        `Component maxima sum to ${sum}, but totalMaximumMarks is ${raw.totalMaximumMarks}.`,
      );
    }
  }
  validatePassRules(raw.passRules, `${path}.passRules`, path, components, componentKeys, issue);

  const src = raw.source;
  if (!isRecord(src)) {
    issue.error(`${path}.source`, 'SUBJECT_SOURCE', 'Subject source metadata is required.');
  } else {
    if (src.verified !== true) {
      issue.error(`${path}.source.verified`, 'SUBJECT_SOURCE_UNVERIFIED', 'Published subjects must be marked verified.');
    }
    if (typeof src.locator !== 'string' || src.locator.trim().length === 0) {
      issue.error(`${path}.source.locator`, 'SUBJECT_SOURCE_LOCATOR', 'Source locator is required.');
    }
    if (typeof src.documentUrl !== 'string' || !src.documentUrl.startsWith('https://')) {
      issue.error(`${path}.source.documentUrl`, 'SUBJECT_SOURCE_URL', 'Source document URL must be an official https URL.');
    }
  }
  return raw as unknown as Subject;
}

function validateElectiveGroup(
  raw: unknown,
  index: number,
  path: string,
  seenSubjectIds: Set<string>,
  seenSubjectCodes: Set<string>,
  issue: IssueCollector,
): ElectiveGroup | null {
  if (!isRecord(raw)) {
    issue.error(path, 'GROUP_TYPE', 'Elective group must be an object.');
    return null;
  }
  const expectedId = `group-${index + 1}`;
  if (raw.id !== expectedId) {
    issue.error(`${path}.id`, 'GROUP_ID', `Elective group id should be "${expectedId}".`);
  }
  if (typeof raw.label !== 'string' || raw.label.trim().length === 0) {
    issue.error(`${path}.label`, 'GROUP_LABEL', 'Elective group label is required.');
  }
  if (typeof raw.officialLabel !== 'string' || raw.officialLabel.trim().length === 0) {
    issue.error(`${path}.officialLabel`, 'GROUP_OFFICIAL_LABEL', 'Official group label must be preserved for traceability.');
  }
  if (raw.choose !== 1) {
    issue.error(`${path}.choose`, 'GROUP_CHOOSE', 'Every verified MSBTE K/F elective group selects exactly one option.');
  }
  if (!Array.isArray(raw.options) || raw.options.length === 0) {
    issue.error(`${path}.options`, 'GROUP_OPTIONS', 'Elective group must contain at least one option.');
    return null;
  }
  const options: Subject[] = [];
  raw.options.forEach((o, i) => {
    const subject = validateSubject(o, `${path}.options[${i}]`, seenSubjectIds, seenSubjectCodes, issue);
    if (subject) options.push(subject);
  });
  if (options.length > 1) {
    const first = options[0];
    for (let i = 1; i < options.length; i += 1) {
      const o = options[i];
      if (!close(o.totalMaximumMarks, first.totalMaximumMarks)) {
        issue.error(
          `${path}.options[${i}].totalMaximumMarks`,
          'ELECTIVE_OPTION_TOTAL_MISMATCH',
          `Elective options must share the same total maximum marks (${o.code}: ${o.totalMaximumMarks} vs ${first.code}: ${first.totalMaximumMarks}).`,
        );
      }
      if (!close(o.credits, first.credits)) {
        issue.error(
          `${path}.options[${i}].credits`,
          'ELECTIVE_OPTION_CREDITS_MISMATCH',
          `Elective options must share the same credits (${o.code}: ${o.credits} vs ${first.code}: ${first.credits}).`,
        );
      }
    }
  }
  return raw as unknown as ElectiveGroup;
}

/**
 * Validate the logical and arithmetic invariants of a semester dataset.
 *
 * This function is dependency-free so it runs identically in Node validation
 * scripts, unit tests and the browser data loader. JSON-Schema shape validation
 * (Ajv) is layered on top in `scripts/validate-data.ts`.
 */
export function validateSemesterDataset(input: unknown): ValidationResult {
  const issue = new IssueCollector();

  if (!isRecord(input)) {
    issue.error('$', 'DATASET_TYPE', 'Dataset must be a JSON object.');
    return { valid: false, issues: issue.issues };
  }
  for (const field of REQUIRED_DATASET_FIELDS) {
    if (input[field] === undefined) {
      issue.error(`$.${field}`, 'DATASET_FIELD_MISSING', `Missing required dataset field "${field}".`);
    }
  }
  if (issue.issues.length > 0) {
    return { valid: false, issues: issue.issues };
  }

  const ds = input as unknown as SemesterDataset;

  if (ds.schemeId !== 'k-scheme' && ds.schemeId !== 'f-scheme') {
    issue.error('$.schemeId', 'DATASET_SCHEME', `Unsupported published scheme "${String(ds.schemeId)}".`);
  } else {
    if (ds.schemeShortName !== SCHEME_SHORT[ds.schemeId]) {
      issue.error('$.schemeShortName', 'DATASET_SCHEME_SHORT', `schemeShortName must be "${SCHEME_SHORT[ds.schemeId]}" for ${ds.schemeId}.`);
    }
    if (ds.scheme !== SCHEME_NAME[ds.schemeId]) {
      issue.error('$.scheme', 'DATASET_SCHEME_NAME', `scheme must be "${SCHEME_NAME[ds.schemeId]}".`);
    }
  }
  if (ds.id !== `${ds.schemeId}:${ds.branchId}:sem-${ds.semester}`) {
    issue.error('$.id', 'DATASET_ID', 'Dataset id must equal "<schemeId>:<branchId>:sem-<semester>".');
  }
  if (typeof ds.branchId !== 'string' || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(ds.branchId)) {
    issue.error('$.branchId', 'DATASET_BRANCH_ID', 'branchId must be a lowercase slug.');
  }
  if (typeof ds.branch !== 'string' || ds.branch.trim().length === 0) {
    issue.error('$.branch', 'DATASET_BRANCH', 'branch name is required.');
  }
  if (typeof ds.branchCode !== 'string' || !/^[A-Z0-9]{2,6}$/.test(ds.branchCode)) {
    issue.error('$.branchCode', 'DATASET_BRANCH_CODE', 'branchCode must be an official uppercase programme code.');
  }
  if (typeof ds.programmeOfficialName !== 'string' || ds.programmeOfficialName.trim().length === 0) {
    issue.error('$.programmeOfficialName', 'DATASET_OFFICIAL_NAME', 'programmeOfficialName is required.');
  }
  if (!Number.isInteger(ds.semester) || ds.semester < 1 || ds.semester > 8) {
    issue.error('$.semester', 'DATASET_SEMESTER', 'semester must be an integer from 1 to 8.');
  }
  if (ds.semesterLabel !== `Semester ${ds.semester}`) {
    issue.error('$.semesterLabel', 'DATASET_SEMESTER_LABEL', 'semesterLabel must be "Semester <n>".');
  }
  if (ds.pattern !== 'semester') {
    issue.error('$.pattern', 'DATASET_PATTERN', 'Pattern must be "semester".');
  }
  if (typeof ds.academicYear !== 'string' || !/^[0-9]{4}-[0-9]{2}$/.test(ds.academicYear)) {
    issue.error('$.academicYear', 'DATASET_YEAR', 'academicYear must look like "2026-27".');
  }
  if (ds.status !== 'complete') {
    issue.error('$.status', 'DATASET_STATUS', 'Published datasets must have status "complete".');
  }
  if (!Array.isArray(ds.issues) || ds.issues.length > 0) {
    issue.error('$.issues', 'DATASET_ISSUES', 'Published datasets must not carry unresolved issues.');
  }
  if (!isFiniteNumber(ds.totalCredits) || ds.totalCredits < 0) {
    issue.error('$.totalCredits', 'DATASET_CREDITS', 'totalCredits must be a non-negative number.');
  }
  if (!isFiniteNumber(ds.totalMaximumMarks) || ds.totalMaximumMarks <= 0) {
    issue.error('$.totalMaximumMarks', 'DATASET_TOTAL', 'totalMaximumMarks must be positive.');
  }

  const official = ds.officialTotals as unknown;
  if (!isRecord(official) || !isFiniteNumber(official.credits) || !isFiniteNumber(official.maximumMarks)) {
    issue.error('$.officialTotals', 'DATASET_OFFICIAL_TOTALS', 'officialTotals must contain numeric credits and maximumMarks.');
  } else {
    if (isFiniteNumber(ds.totalCredits) && !close(ds.totalCredits, official.credits)) {
      issue.error('$.totalCredits', 'DATASET_CREDITS_MISMATCH', `totalCredits ${ds.totalCredits} does not match official total ${official.credits}.`);
    }
    if (isFiniteNumber(ds.totalMaximumMarks) && !close(ds.totalMaximumMarks, official.maximumMarks)) {
      issue.error('$.totalMaximumMarks', 'DATASET_TOTAL_MISMATCH', `totalMaximumMarks ${ds.totalMaximumMarks} does not match official total ${official.maximumMarks}.`);
    }
  }

  const src = ds.source as unknown;
  if (!isRecord(src)) {
    issue.error('$.source', 'DATASET_SOURCE', 'Dataset source metadata is required.');
  } else {
    if (src.verified !== true) {
      issue.error('$.source.verified', 'DATASET_SOURCE_UNVERIFIED', 'Published datasets must be marked verified.');
    }
    if (typeof src.documentUrl !== 'string' || !src.documentUrl.startsWith('https://')) {
      issue.error('$.source.documentUrl', 'DATASET_SOURCE_URL', 'documentUrl must be an https URL.');
    }
    if (typeof src.portalUrl !== 'string' || !src.portalUrl.startsWith('https://')) {
      issue.error('$.source.portalUrl', 'DATASET_PORTAL_URL', 'portalUrl must be an https URL.');
    }
    if (typeof src.verifiedAt !== 'string' || !/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(src.verifiedAt)) {
      issue.error('$.source.verifiedAt', 'DATASET_SOURCE_DATE', 'verifiedAt must be an ISO date (YYYY-MM-DD).');
    }
    if (isRecord(src.request)) {
      if (src.request.scheme !== ds.schemeShortName) {
        issue.error('$.source.request.scheme', 'DATASET_REQUEST_SCHEME', 'Source request scheme must match schemeShortName.');
      }
      if (src.request.course_code !== ds.branchCode) {
        issue.error('$.source.request.course_code', 'DATASET_REQUEST_CODE', 'Source request course_code must match branchCode.');
      }
    } else {
      issue.error('$.source.request', 'DATASET_REQUEST', 'Source request metadata is required.');
    }
  }

  const seenSubjectIds = new Set<string>();
  const seenSubjectCodes = new Set<string>();
  const compulsory: Subject[] = [];
  if (!Array.isArray(ds.subjects) || ds.subjects.length === 0) {
    issue.error('$.subjects', 'SUBJECTS_MISSING', 'Dataset must contain at least one compulsory subject.');
  } else {
    ds.subjects.forEach((s, i) => {
      const subject = validateSubject(s, `$.subjects[${i}]`, seenSubjectIds, seenSubjectCodes, issue);
      if (subject) compulsory.push(subject);
    });
  }

  const groups: ElectiveGroup[] = [];
  if (!Array.isArray(ds.electiveGroups)) {
    issue.error('$.electiveGroups', 'GROUPS_TYPE', 'electiveGroups must be an array.');
  } else {
    ds.electiveGroups.forEach((g, i) => {
      const group = validateElectiveGroup(g, i, `$.electiveGroups[${i}]`, seenSubjectIds, seenSubjectCodes, issue);
      if (group) groups.push(group);
    });
  }

  // Recompute semester totals using one chosen option per elective group.
  if (compulsory.length === ds.subjects.length) {
    let credits = compulsory.reduce((sum, s) => sum + s.credits, 0);
    let marks = compulsory.reduce((sum, s) => sum + s.totalMaximumMarks, 0);
    let optionsComplete = true;
    for (const g of groups) {
      if (g.options.length === 0) {
        optionsComplete = false;
        continue;
      }
      credits += g.options[0].credits * g.choose;
      marks += g.options[0].totalMaximumMarks * g.choose;
    }
    if (optionsComplete && groups.length === ds.electiveGroups.length) {
      if (isFiniteNumber(ds.totalCredits) && !close(credits, ds.totalCredits)) {
        issue.error('$.totalCredits', 'TOTAL_CREDITS_RECOMPUTE', `Computed credits ${credits} do not equal dataset totalCredits ${ds.totalCredits}.`);
      }
      if (isFiniteNumber(ds.totalMaximumMarks) && !close(marks, ds.totalMaximumMarks)) {
        issue.error('$.totalMaximumMarks', 'TOTAL_MARKS_RECOMPUTE', `Computed maximum marks ${marks} do not equal dataset totalMaximumMarks ${ds.totalMaximumMarks}.`);
      }
      if (isRecord(official) && isFiniteNumber(official.credits) && !close(credits, official.credits)) {
        issue.error('$.officialTotals.credits', 'OFFICIAL_CREDITS_RECOMPUTE', `Computed credits ${credits} do not equal official total ${official.credits}.`);
      }
      if (isRecord(official) && isFiniteNumber(official.maximumMarks) && !close(marks, official.maximumMarks)) {
        issue.error('$.officialTotals.maximumMarks', 'OFFICIAL_MARKS_RECOMPUTE', `Computed marks ${marks} do not equal official total ${official.maximumMarks}.`);
      }
    }
  }

  return { valid: issue.issues.every((i) => i.severity !== 'error'), issues: issue.issues };
}

/** Convenience guard used by the browser data loader. */
export function isValidSemesterDataset(input: unknown): input is SemesterDataset {
  return validateSemesterDataset(input).valid;
}

/** Human-readable one-line summary of the first validation errors. */
export function summarizeIssues(issues: ValidationIssue[], limit = 5): string {
  const errors = issues.filter((i) => i.severity === 'error');
  const shown = errors.slice(0, limit).map((i) => `${i.path}: ${i.message}`);
  if (errors.length > limit) shown.push(`…and ${errors.length - limit} more`);
  return shown.join('; ');
}
