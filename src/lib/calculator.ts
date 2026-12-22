/**
 * Generic, data-driven MSBTE semester marks engine.
 *
 * The engine knows nothing about specific branches or subjects: every maximum,
 * component and pass rule comes from the verified official dataset. Marks are
 * supplied as raw strings from the UI (or numbers in tests) so blank versus
 * entered-zero stays unambiguous.
 */
import type {
  ComponentDefinition,
  ComponentKey,
  ElectiveGroup,
  PassRule,
  SemesterDataset,
  Subject,
} from '@/types/curriculum';
import {
  classifyResult,
  resolveThresholds,
  type ResultClassification,
  type Thresholds,
} from './result-classification';

export type RawMark = string | number | null | undefined;
export type MarksInput = Record<string, Partial<Record<ComponentKey, RawMark>>>;
export type SelectionInput = Record<string, string | null | undefined>;

export interface CalculatorInput {
  marks?: MarksInput;
  selections?: SelectionInput;
}

export type ComponentError = 'invalid-format' | 'out-of-range';

export interface ComponentEvaluation {
  key: ComponentKey;
  label: string;
  max: number;
  /** Official component minimum when printed separately; otherwise null. */
  min: number | null;
  raw: string;
  hasInput: boolean;
  /** Parsed integer value when the input is valid; otherwise null. */
  value: number | null;
  valid: boolean;
  error: ComponentError | null;
}

export type RuleStatus = 'satisfied' | 'need-more' | 'impossible' | 'failed';

export interface RuleEvaluation {
  rule: PassRule;
  components: ComponentKey[];
  min: number;
  /** Sum of valid entered values among the rule's components. */
  current: number;
  /** Maximum marks still available in the rule's components that are not validly entered. */
  remainingMax: number;
  shortfall: number;
  possible: boolean;
  allComponentsValid: boolean;
  status: RuleStatus;
}

export type SubjectStatus = 'not-started' | 'in-progress' | 'pass' | 'fail';

export interface SubjectEvaluation {
  subjectId: string;
  code: string;
  title: string;
  abbr: string;
  credits: number;
  totalMaximumMarks: number;
  components: ComponentEvaluation[];
  rules: RuleEvaluation[];
  marksObtained: number;
  /** Percentage of this subject's maximum from valid entries; null when nothing is entered. */
  percentage: number | null;
  enteredComponents: number;
  totalComponents: number;
  invalidComponents: number;
  hasAnyInput: boolean;
  /** True when every component has a valid value. */
  complete: boolean;
  allRulesSatisfied: boolean;
  /** True when at least one official pass rule is already failed or can no longer be met. */
  definitelyFailed: boolean;
  passed: boolean;
  failed: boolean;
  status: SubjectStatus;
}

export interface ElectiveGroupEvaluation {
  groupId: string;
  label: string;
  group: ElectiveGroup;
  /** Raw selection value from input (may be invalid). */
  requestedOptionId: string | null;
  /** Validated selected option subject id, or null when nothing valid is selected. */
  selectedOptionId: string | null;
  missing: boolean;
  selectedEvaluation: SubjectEvaluation | null;
}

export type OverallStatus = 'incomplete' | 'pass' | 'fail';

export interface SemesterEvaluation {
  datasetId: string;
  compulsory: SubjectEvaluation[];
  electives: ElectiveGroupEvaluation[];
  selectedSubjects: SubjectEvaluation[];
  allElectivesSelected: boolean;
  missingSelections: string[];
  /** Maximum marks of selected subjects only (compulsory + chosen electives). */
  selectedMaximumMarks: number;
  /** Official full semester maximum (includes one option per elective group). */
  semesterMaximumMarks: number;
  totalCredits: number;
  marksObtained: number;
  percentage: number | null;
  totalComponents: number;
  validComponents: number;
  invalidComponents: number;
  /** Components still missing a valid value (blank or invalid). */
  remainingComponents: number;
  hasAnyInput: boolean;
  complete: boolean;
  allSubjectsPassed: boolean;
  subjectsPassed: number;
  subjectsFailed: number;
  subjectsInProgress: number;
  subjectsNotStarted: number;
  status: OverallStatus;
  classification: ResultClassification;
  thresholds: Thresholds;
}

export interface RuleNeed {
  rule: PassRule;
  components: ComponentKey[];
  min: number;
  current: number;
  shortfall: number;
  remainingMax: number;
  status: RuleStatus;
}

export interface SubjectNeed {
  subjectId: string;
  code: string;
  title: string;
  abbr: string;
  totalMaximumMarks: number;
  marksObtained: number;
  status: SubjectStatus;
  complete: boolean;
  /** True when every official pass rule is already satisfied. */
  passed: boolean;
  /** False when a rule is failed or can no longer be met. */
  passPossible: boolean;
  /** Additional marks needed across remaining components to pass; 0 if already passed, null if impossible. */
  passAdditionalNeeded: number | null;
  rules: RuleNeed[];
}

export interface RemainingComponentNeed {
  subjectId: string;
  code: string;
  abbr: string;
  title: string;
  componentKey: ComponentKey;
  componentLabel: string;
  max: number;
  min: number | null;
  /** Minimum marks needed in this component for the overall target if every other blank component is scored at maximum. */
  needIfOthersFull: number;
}

export interface ComponentTargetPlan {
  componentKey: ComponentKey;
  componentLabel: string;
  max: number;
  /** Suggested marks to score in this remaining component under the balanced plan. */
  suggested: number;
}

export interface SubjectTargetPlan {
  subjectId: string;
  code: string;
  title: string;
  abbr: string;
  totalMaximumMarks: number;
  marksObtained: number;
  /** Maximum marks still blank in this subject. */
  remainingMarks: number;
  /** Marks suggested across this subject's remaining components. */
  allocatedMarks: number;
  projectedMarks: number;
  projectedPercentage: number;
  /** One entry per remaining component in this subject. */
  components: ComponentTargetPlan[];
}

export interface TargetAnalysis {
  targetPercentage: number;
  /** Minimum integer marks required in the semester to reach the target (ceiling of target% × maximum). */
  targetMarks: number;
  fullMaximumMarks: number;
  marksObtained: number;
  /** Percentage from marks obtained so far. */
  currentPercentage: number;
  /** Maximum marks still available from components without a valid value. */
  remainingMarks: number;
  /** Additional marks needed from remaining components; 0 when already reached. */
  marksNeeded: number;
  maxAchievableMarks: number;
  /** Best possible percentage if every remaining component is scored full. */
  bestAchievablePercentage: number;
  achievable: boolean;
  alreadyReached: boolean;
  /** Average percentage needed across remaining components; 0 when already reached, null when nothing remains. */
  requiredRemainingAverage: number | null;
  /**
   * Marks that must still be scored in remaining components to clear every
   * outstanding official pass rule (for subjects that can still pass).
   */
  mandatoryPassMarks: number;
  /** True when clearing pass rules needs more marks than the target percentage alone. */
  passNeedsMoreThanTarget: boolean;
  /** Total marks assigned by the balanced plan (pass minima first, then target). */
  plannedMarks: number;
  projectedMarks: number;
  projectedPercentage: number;
  remainingComponents: RemainingComponentNeed[];
  subjectNeeds: SubjectNeed[];
  /** Balanced per-subject plan showing one feasible way to reach the target. */
  subjectPlans: SubjectTargetPlan[];
}

const EPS = 1e-9;

interface AllocationItem {
  key: string;
  capacity: number;
}

/**
 * Split an integer mark target across items in proportion to their remaining
 * capacity, using largest-remainder rounding so the parts always sum exactly
 * to the requested amount (capped at total capacity).
 */
function allocateProportionally(amount: number, items: AllocationItem[]): Map<string, number> {
  const result = new Map<string, number>();
  const totalCapacity = items.reduce((sum, item) => sum + Math.max(0, item.capacity), 0);
  const toAllocate = Math.max(0, Math.min(Math.floor(amount), totalCapacity));
  if (toAllocate <= 0 || totalCapacity <= 0) return result;

  const entries = items.map((item) => {
    const exact = (toAllocate * item.capacity) / totalCapacity;
    const base = Math.min(item.capacity, Math.floor(exact));
    result.set(item.key, base);
    return { key: item.key, capacity: item.capacity, remainder: exact - base };
  });

  let leftover = toAllocate - entries.reduce((sum, entry) => sum + (result.get(entry.key) ?? 0), 0);
  entries.sort((a, b) => b.remainder - a.remainder || b.capacity - a.capacity || a.key.localeCompare(b.key));

  let cursor = 0;
  let guard = entries.length * 4 + 8;
  while (leftover > 0 && entries.length > 0 && guard-- > 0) {
    const entry = entries[cursor % entries.length];
    cursor += 1;
    const current = result.get(entry.key) ?? 0;
    if (current < entry.capacity) {
      result.set(entry.key, current + 1);
      leftover -= 1;
    }
  }
  return result;
}

function normalizeRaw(value: RawMark): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'number') return Number.isFinite(value) ? String(value) : '';
  return value.trim();
}

/** Evaluate one component input against its official maximum. Only non-negative integers are accepted. */
export function evaluateComponent(definition: ComponentDefinition, rawValue: RawMark): ComponentEvaluation {
  const raw = normalizeRaw(rawValue);
  const hasInput = raw.length > 0;
  let value: number | null = null;
  let error: ComponentError | null = null;

  if (hasInput) {
    if (!/^\d+$/.test(raw)) {
      error = 'invalid-format';
    } else {
      const parsed = Number(raw);
      if (!Number.isSafeInteger(parsed) || parsed < 0 || parsed > definition.max) {
        error = 'out-of-range';
      } else {
        value = parsed;
      }
    }
  }

  return {
    key: definition.key,
    label: definition.label,
    max: definition.max,
    min: definition.min,
    raw,
    hasInput,
    value,
    valid: value !== null,
    error,
  };
}

function evaluatePassRule(rule: PassRule, componentMap: Map<ComponentKey, ComponentEvaluation>): RuleEvaluation {
  const evals = rule.components
    .map((key) => componentMap.get(key))
    .filter((c): c is ComponentEvaluation => Boolean(c));
  const current = evals.reduce((sum, c) => sum + (c.valid ? (c.value as number) : 0), 0);
  const remainingMax = evals.reduce((sum, c) => sum + (c.valid ? 0 : c.max), 0);
  const allComponentsValid = evals.length === rule.components.length && evals.every((c) => c.valid);
  const possible = current + remainingMax + EPS >= rule.min;
  const shortfall = Math.max(0, rule.min - current);

  let status: RuleStatus;
  if (current + EPS >= rule.min) status = 'satisfied';
  else if (allComponentsValid) status = 'failed';
  else if (!possible) status = 'impossible';
  else status = 'need-more';

  return {
    rule,
    components: [...rule.components],
    min: rule.min,
    current,
    remainingMax,
    shortfall,
    possible,
    allComponentsValid,
    status,
  };
}

/** Evaluate one subject from raw component marks. */
export function evaluateSubject(subject: Subject, marks: Partial<Record<ComponentKey, RawMark>> = {}): SubjectEvaluation {
  const components = subject.components.map((c) => evaluateComponent(c, marks[c.key]));
  const componentMap = new Map<ComponentKey, ComponentEvaluation>(components.map((c) => [c.key, c]));

  const rules = subject.passRules.map((rule) => evaluatePassRule(rule, componentMap));
  const marksObtained = components.reduce((sum, c) => sum + (c.value ?? 0), 0);
  const totalMaximumMarks = components.reduce((sum, c) => sum + c.max, 0);
  const enteredComponents = components.filter((c) => c.valid).length;
  const invalidComponents = components.filter((c) => c.error !== null).length;
  const hasAnyInput = components.some((c) => c.hasInput);
  const complete = components.every((c) => c.valid);
  const allRulesSatisfied = rules.every((r) => r.status === 'satisfied');
  const definitelyFailed = rules.some((r) => r.status === 'failed' || r.status === 'impossible');
  const passed = complete && allRulesSatisfied;
  const failed = definitelyFailed || (complete && !allRulesSatisfied);
  const percentage = hasAnyInput && totalMaximumMarks > 0 ? (marksObtained / totalMaximumMarks) * 100 : null;

  let status: SubjectStatus;
  if (passed) status = 'pass';
  else if (failed) status = 'fail';
  else if (!hasAnyInput) status = 'not-started';
  else status = 'in-progress';

  return {
    subjectId: subject.id,
    code: subject.code,
    title: subject.title,
    abbr: subject.abbr,
    credits: subject.credits,
    totalMaximumMarks,
    components,
    rules,
    marksObtained,
    percentage,
    enteredComponents,
    totalComponents: components.length,
    invalidComponents,
    hasAnyInput,
    complete,
    allRulesSatisfied,
    definitelyFailed,
    passed,
    failed,
    status,
  };
}

/** Evaluate one elective group, preserving marks for every option in the marks map. */
export function evaluateElectiveGroup(
  group: ElectiveGroup,
  input: CalculatorInput = {},
): ElectiveGroupEvaluation {
  const marks = input.marks ?? {};
  const selections = input.selections ?? {};
  const raw = selections[group.id];
  const requestedOptionId = typeof raw === 'string' && raw.length > 0 ? raw : null;
  const option = requestedOptionId ? group.options.find((o) => o.id === requestedOptionId) : undefined;
  const selectedEvaluation = option ? evaluateSubject(option, marks[option.id] ?? {}) : null;
  return {
    groupId: group.id,
    label: group.label,
    group,
    requestedOptionId,
    selectedOptionId: option ? option.id : null,
    missing: !option,
    selectedEvaluation,
  };
}

/** Evaluate the whole semester. */
export function evaluateSemester(
  dataset: SemesterDataset,
  input: CalculatorInput = {},
  thresholds?: Partial<Thresholds> | null,
): SemesterEvaluation {
  const marks = input.marks ?? {};
  const resolved = resolveThresholds(thresholds);

  const compulsory = dataset.subjects.map((s) => evaluateSubject(s, marks[s.id] ?? {}));
  const electives = dataset.electiveGroups.map((g) => evaluateElectiveGroup(g, input));
  const selectedElectives = electives
    .map((g) => g.selectedEvaluation)
    .filter((e): e is SubjectEvaluation => e !== null);
  const selectedSubjects = [...compulsory, ...selectedElectives];
  const missingSelections = electives.filter((g) => g.missing).map((g) => g.groupId);
  const allElectivesSelected = missingSelections.length === 0;

  const selectedMaximumMarks = selectedSubjects.reduce((sum, s) => sum + s.totalMaximumMarks, 0);
  const semesterMaximumMarks = dataset.totalMaximumMarks;
  const totalCredits =
    compulsory.reduce((sum, s) => sum + s.credits, 0) +
    electives.reduce((sum, g) => {
      const opt = g.selectedEvaluation
        ? g.group.options.find((o) => o.id === g.selectedOptionId)
        : g.group.options[0];
      return sum + (opt?.credits ?? 0) * g.group.choose;
    }, 0);
  const marksObtained = selectedSubjects.reduce((sum, s) => sum + s.marksObtained, 0);
  const totalComponents = selectedSubjects.reduce((sum, s) => sum + s.totalComponents, 0);
  const validComponents = selectedSubjects.reduce((sum, s) => sum + s.enteredComponents, 0);
  const invalidComponents = selectedSubjects.reduce((sum, s) => sum + s.invalidComponents, 0);
  const remainingComponents = totalComponents - validComponents;
  const hasAnyInput = selectedSubjects.some((s) => s.hasAnyInput);
  const complete = allElectivesSelected && selectedSubjects.every((s) => s.complete);
  const allSubjectsPassed = complete && selectedSubjects.every((s) => s.passed);
  const subjectsFailed = selectedSubjects.filter((s) => s.status === 'fail').length;
  const percentage =
    hasAnyInput && allElectivesSelected && semesterMaximumMarks > 0
      ? (marksObtained / semesterMaximumMarks) * 100
      : null;
  const classification = classifyResult(
    percentage ?? 0,
    allSubjectsPassed,
    complete,
    resolved,
    subjectsFailed > 0,
  );

  let status: OverallStatus;
  if (!complete) status = 'incomplete';
  else status = allSubjectsPassed ? 'pass' : 'fail';

  return {
    datasetId: dataset.id,
    compulsory,
    electives,
    selectedSubjects,
    allElectivesSelected,
    missingSelections,
    selectedMaximumMarks,
    semesterMaximumMarks,
    totalCredits,
    marksObtained,
    percentage,
    totalComponents,
    validComponents,
    invalidComponents,
    remainingComponents,
    hasAnyInput,
    complete,
    allSubjectsPassed,
    subjectsPassed: selectedSubjects.filter((s) => s.status === 'pass').length,
    subjectsFailed,
    subjectsInProgress: selectedSubjects.filter((s) => s.status === 'in-progress').length,
    subjectsNotStarted: selectedSubjects.filter((s) => s.status === 'not-started').length,
    status,
    classification,
    thresholds: resolved,
  };
}

/** Per-subject "what do I need to pass" analysis from an existing evaluation. */
export function buildSubjectNeed(evaluation: SubjectEvaluation): SubjectNeed {
  const rules: RuleNeed[] = evaluation.rules.map((r) => ({
    rule: r.rule,
    components: r.components,
    min: r.min,
    current: r.current,
    shortfall: r.shortfall,
    remainingMax: r.remainingMax,
    status: r.status,
  }));
  const passed = evaluation.complete && rules.every((r) => r.status === 'satisfied');
  const passPossible = rules.every((r) => r.status !== 'failed' && r.status !== 'impossible');
  const passAdditionalNeeded = passed
    ? 0
    : passPossible
      ? rules.reduce((sum, r) => sum + (r.status === 'satisfied' ? 0 : r.shortfall), 0)
      : null;
  return {
    subjectId: evaluation.subjectId,
    code: evaluation.code,
    title: evaluation.title,
    abbr: evaluation.abbr,
    totalMaximumMarks: evaluation.totalMaximumMarks,
    marksObtained: evaluation.marksObtained,
    status: evaluation.status,
    complete: evaluation.complete,
    passed,
    passPossible,
    passAdditionalNeeded,
    rules,
  };
}

/** Aggregate "what do I need for this target percentage" analysis. Returns null if absent/invalid target or electives are not selected. */
export function evaluateTarget(
  dataset: SemesterDataset,
  input: CalculatorInput,
  targetPercentage: number,
  thresholds?: Partial<Thresholds> | null,
): TargetAnalysis | null {
  if (typeof targetPercentage !== 'number' || !Number.isFinite(targetPercentage) || targetPercentage < 0 || targetPercentage > 100) {
    return null;
  }
  const evaluation = evaluateSemester(dataset, input, thresholds);
  if (!evaluation.allElectivesSelected) return null;

  const fullMaximumMarks = evaluation.semesterMaximumMarks;
  const marksObtained = evaluation.marksObtained;
  const targetMarks = Math.min(
    fullMaximumMarks,
    Math.max(0, Math.ceil((fullMaximumMarks * targetPercentage) / 100 - EPS)),
  );

  const remainingComponents: RemainingComponentNeed[] = [];
  for (const subjectEval of evaluation.selectedSubjects) {
    for (const comp of subjectEval.components) {
      if (comp.valid) continue;
      remainingComponents.push({
        subjectId: subjectEval.subjectId,
        code: subjectEval.code,
        abbr: subjectEval.abbr,
        title: subjectEval.title,
        componentKey: comp.key,
        componentLabel: comp.label,
        max: comp.max,
        min: comp.min,
        needIfOthersFull: 0,
      });
    }
  }

  const remainingMarks = remainingComponents.reduce((sum, c) => sum + c.max, 0);
  const marksNeeded = Math.max(0, targetMarks - marksObtained);
  const maxAchievableMarks = marksObtained + remainingMarks;
  const achievable = maxAchievableMarks + EPS >= targetMarks;
  const alreadyReached = marksObtained + EPS >= targetMarks;

  const subjectById = new Map(evaluation.selectedSubjects.map((s) => [s.subjectId, s]));
  for (const c of remainingComponents) {
    let minNeeded = Math.max(0, marksNeeded - (remainingMarks - c.max));
    const subjectEval = subjectById.get(c.subjectId);
    if (subjectEval && !subjectEval.definitelyFailed) {
      for (const rule of subjectEval.rules) {
        if (rule.status !== 'need-more' || !rule.components.includes(c.componentKey)) continue;
        const minForRule = Math.max(0, rule.shortfall - (rule.remainingMax - c.max));
        if (minForRule > minNeeded) minNeeded = minForRule;
      }
    }
    c.needIfOthersFull = minNeeded;
  }

  const planKey = (subjectId: string, componentKey: ComponentKey): string => `${subjectId}::${componentKey}`;
  const capacity = new Map<string, number>();
  const allocation = new Map<string, number>();
  for (const c of remainingComponents) {
    const key = planKey(c.subjectId, c.componentKey);
    capacity.set(key, c.max);
    allocation.set(key, 0);
  }

  // Step 1 — satisfy outstanding official pass rules first. Every rule shortfall
  // is spread across that rule's still-blank components, so the suggested plan
  // never reaches the target percentage while quietly failing a subject.
  // Subjects that have already failed a rule can no longer pass and are skipped.
  for (const subjectEval of evaluation.selectedSubjects) {
    if (subjectEval.definitelyFailed) continue;
    for (const rule of subjectEval.rules) {
      if (rule.status !== 'need-more') continue;
      const candidates: AllocationItem[] = [];
      for (const componentKey of rule.components) {
        const key = planKey(subjectEval.subjectId, componentKey);
        const total = capacity.get(key);
        if (total === undefined) continue;
        const residual = total - (allocation.get(key) ?? 0);
        if (residual > 0) candidates.push({ key, capacity: residual });
      }
      if (candidates.length === 0) continue;
      const assigned = allocateProportionally(rule.shortfall, candidates);
      for (const [key, value] of assigned) {
        allocation.set(key, (allocation.get(key) ?? 0) + value);
      }
    }
  }
  const mandatoryPassMarks = [...allocation.values()].reduce((sum, value) => sum + value, 0);

  // Step 2 — spread the remaining target deficit evenly (proportional to each
  // component's remaining capacity) on top of the pass-rule allocation.
  const extraNeeded = Math.max(0, marksNeeded - mandatoryPassMarks);
  if (extraNeeded > 0) {
    const residualItems: AllocationItem[] = [];
    for (const c of remainingComponents) {
      const key = planKey(c.subjectId, c.componentKey);
      const residual = (capacity.get(key) ?? 0) - (allocation.get(key) ?? 0);
      if (residual > 0) residualItems.push({ key, capacity: residual });
    }
    const extra = allocateProportionally(extraNeeded, residualItems);
    for (const [key, value] of extra) {
      allocation.set(key, (allocation.get(key) ?? 0) + value);
    }
  }

  const plannedMarks = [...allocation.values()].reduce((sum, value) => sum + value, 0);
  const projectedMarks = marksObtained + plannedMarks;
  const projectedPercentage = fullMaximumMarks > 0 ? (projectedMarks / fullMaximumMarks) * 100 : 0;
  const currentPercentage = fullMaximumMarks > 0 ? (marksObtained / fullMaximumMarks) * 100 : 0;
  const bestAchievablePercentage = fullMaximumMarks > 0 ? (maxAchievableMarks / fullMaximumMarks) * 100 : 0;
  const effectiveNeeded = Math.max(marksNeeded, mandatoryPassMarks);
  const requiredRemainingAverage =
    effectiveNeeded === 0
      ? 0
      : remainingMarks > 0
        ? (effectiveNeeded / remainingMarks) * 100
        : null;
  const passNeedsMoreThanTarget = mandatoryPassMarks > marksNeeded + EPS;

  const subjectPlans: SubjectTargetPlan[] = evaluation.selectedSubjects.map((subjectEval) => {
    const planComponents: ComponentTargetPlan[] = subjectEval.components
      .filter((comp) => !comp.valid)
      .map((comp) => ({
        componentKey: comp.key,
        componentLabel: comp.label,
        max: comp.max,
        suggested: allocation.get(planKey(subjectEval.subjectId, comp.key)) ?? 0,
      }));
    const allocatedMarks = planComponents.reduce((sum, comp) => sum + comp.suggested, 0);
    const subjectRemaining = planComponents.reduce((sum, comp) => sum + comp.max, 0);
    const subjectProjected = subjectEval.marksObtained + allocatedMarks;
    return {
      subjectId: subjectEval.subjectId,
      code: subjectEval.code,
      title: subjectEval.title,
      abbr: subjectEval.abbr,
      totalMaximumMarks: subjectEval.totalMaximumMarks,
      marksObtained: subjectEval.marksObtained,
      remainingMarks: subjectRemaining,
      allocatedMarks,
      projectedMarks: subjectProjected,
      projectedPercentage:
        subjectEval.totalMaximumMarks > 0 ? (subjectProjected / subjectEval.totalMaximumMarks) * 100 : 0,
      components: planComponents,
    };
  });

  return {
    targetPercentage,
    targetMarks,
    fullMaximumMarks,
    marksObtained,
    currentPercentage,
    remainingMarks,
    marksNeeded,
    maxAchievableMarks,
    bestAchievablePercentage,
    achievable,
    alreadyReached,
    requiredRemainingAverage,
    mandatoryPassMarks,
    passNeedsMoreThanTarget,
    plannedMarks,
    projectedMarks,
    projectedPercentage,
    remainingComponents,
    subjectNeeds: evaluation.selectedSubjects.map(buildSubjectNeed),
    subjectPlans,
  };
}

/** Extract raw marks for all subjects as stored by the UI (kept for convenience / serialization). */
export function sanitizeMarksForStorage(input: CalculatorInput): CalculatorInput {
  const marks: MarksInput = {};
  for (const [subjectId, comps] of Object.entries(input.marks ?? {})) {
    const clean: Partial<Record<ComponentKey, string>> = {};
    for (const [key, value] of Object.entries(comps ?? {})) {
      const raw = normalizeRaw(value);
      if (raw !== '') clean[key as ComponentKey] = raw;
    }
    if (Object.keys(clean).length > 0) marks[subjectId] = clean;
  }
  const selections: SelectionInput = {};
  for (const [groupId, optionId] of Object.entries(input.selections ?? {})) {
    if (typeof optionId === 'string' && optionId.length > 0) selections[groupId] = optionId;
  }
  return { marks, selections };
}
