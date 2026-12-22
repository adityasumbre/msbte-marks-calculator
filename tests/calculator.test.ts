import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  buildSubjectNeed,
  evaluateComponent,
  evaluateElectiveGroup,
  evaluateSemester,
  evaluateSubject,
  evaluateTarget,
  sanitizeMarksForStorage,
  type CalculatorInput,
} from '@/lib/calculator';
import {
  classifyPercentage,
  classifyResult,
  DEFAULT_THRESHOLDS,
  getBands,
  resolveThresholds,
  validateThresholds,
} from '@/lib/result-classification';
import { validateSemesterDataset } from '@/lib/validation';
import type { ComponentDefinition, SemesterDataset, Subject } from '@/types/curriculum';

const DATA_ROOT = path.join(process.cwd(), 'public', 'data');

function loadDataset(relativePath: string): SemesterDataset {
  const raw: unknown = JSON.parse(readFileSync(path.join(DATA_ROOT, relativePath), 'utf8'));
  const result = validateSemesterDataset(raw);
  if (!result.valid) throw new Error(`Fixture ${relativePath} is invalid`);
  return raw as SemesterDataset;
}

/** K-Scheme Computer Engineering Semester 1 (7 compulsory subjects, no electives). */
const CO_SEM1 = loadDataset('k-scheme/computer-engineering/sem-1.json');
/** K-Scheme Computer Engineering Semester 5 (5 compulsory + one 3-option elective group). */
const CO_SEM5 = loadDataset('k-scheme/computer-engineering/sem-5.json');
/** F-Scheme Computer Engineering Semester 3. */
const F_PCO_SEM3 = loadDataset('f-scheme/computer-engineering/sem-3.json');

function fullMarksFor(subject: Subject): Record<string, number> {
  return Object.fromEntries(subject.components.map((c) => [c.key, c.max]));
}

/** Fill selected subjects to full marks. */
function fullMarks(dataset: SemesterDataset, selections: Record<string, string> = {}): CalculatorInput {
  const marks: NonNullable<CalculatorInput['marks']> = {};
  for (const s of dataset.subjects) marks[s.id] = fullMarksFor(s);
  for (const g of dataset.electiveGroups) {
    const opt = g.options.find((o) => o.id === selections[g.id]);
    if (opt) marks[opt.id] = fullMarksFor(opt);
  }
  return { marks, selections };
}

/** Clone a dataset with one subject replaced (keeps totals untouched for engine-only tests). */
function withSubject(dataset: SemesterDataset, subjectId: string, mutate: (s: Subject) => Subject): SemesterDataset {
  return {
    ...dataset,
    subjects: dataset.subjects.map((s) => (s.id === subjectId ? mutate(structuredClone(s)) : s)),
  };
}

describe('evaluateComponent', () => {
  const definition: ComponentDefinition = {
    id: 'sa-th',
    key: 'SA-TH',
    label: 'Summative Assessment - Theory (SA-TH)',
    max: 70,
    min: null,
    contributesToTotal: true,
    separatePassingRequired: false,
    allowDecimal: false,
  };

  it('treats blank values as not entered (never as zero)', () => {
    for (const blank of ['', '   ', null, undefined]) {
      const result = evaluateComponent(definition, blank);
      expect(result.hasInput).toBe(false);
      expect(result.valid).toBe(false);
      expect(result.value).toBeNull();
      expect(result.error).toBeNull();
    }
  });

  it('accepts zero and the maximum as inclusive integers', () => {
    expect(evaluateComponent(definition, '0')).toMatchObject({ value: 0, valid: true, error: null });
    expect(evaluateComponent(definition, ' 70 ')).toMatchObject({ value: 70, valid: true, error: null });
    expect(evaluateComponent(definition, 42)).toMatchObject({ value: 42, valid: true, error: null });
  });

  it('rejects out-of-range values above the official maximum', () => {
    expect(evaluateComponent(definition, '71')).toMatchObject({ valid: false, error: 'out-of-range', value: null });
    expect(evaluateComponent(definition, '999')).toMatchObject({ valid: false, error: 'out-of-range' });
  });

  it('rejects decimals, negatives, scientific notation and text', () => {
    for (const bad of ['-1', '40.5', '40.0', '1e2', '4 0', 'abc', '+40', '40%', '४०']) {
      const result = evaluateComponent(definition, bad);
      expect(result.hasInput, bad).toBe(true);
      expect(result.valid, bad).toBe(false);
      expect(result.error, bad).toBe('invalid-format');
    }
  });

  it('rejects absurdly large safe-integer overflow strings as out of range', () => {
    const result = evaluateComponent(definition, '9'.repeat(30));
    expect(result.valid).toBe(false);
    expect(result.error).toBe('out-of-range');
  });
});

describe('evaluateSubject — official pass rules (K-Scheme BMS 311302)', () => {
  // BASIC MATHEMATICS: FA-TH 30 + SA-TH 70 + SLA 25 (min 10); rules: theory >= 40, SLA >= 10.
  const bms = CO_SEM1.subjects.find((s) => s.code === '311302')!;

  it('has the expected fixture shape', () => {
    expect(bms).toBeDefined();
    expect(bms.totalMaximumMarks).toBe(125);
    expect(bms.passRules.map((r) => r.type)).toEqual(['aggregate_min', 'component_min']);
  });

  it('passes at the exact inclusive boundaries (theory 40, SLA 10)', () => {
    const result = evaluateSubject(bms, { 'FA-TH': 20, 'SA-TH': 20, SLA: 10 });
    expect(result.complete).toBe(true);
    expect(result.passed).toBe(true);
    expect(result.failed).toBe(false);
    expect(result.status).toBe('pass');
    expect(result.marksObtained).toBe(50);
  });

  it('passes when the aggregate theory minimum is met entirely by SA-TH', () => {
    const result = evaluateSubject(bms, { 'FA-TH': 30, 'SA-TH': 10, SLA: 25 });
    expect(result.rules[0]).toMatchObject({ current: 40, status: 'satisfied' });
    expect(result.passed).toBe(true);
  });

  it('fails by one mark below the aggregate theory minimum', () => {
    const result = evaluateSubject(bms, { 'FA-TH': 19, 'SA-TH': 20, SLA: 25 });
    expect(result.complete).toBe(true);
    expect(result.passed).toBe(false);
    expect(result.failed).toBe(true);
    expect(result.status).toBe('fail');
    expect(result.rules[0]).toMatchObject({ current: 39, status: 'failed' });
  });

  it('fails by one mark below the separate SLA minimum even with full theory', () => {
    const result = evaluateSubject(bms, { 'FA-TH': 30, 'SA-TH': 70, SLA: 9 });
    expect(result.passed).toBe(false);
    expect(result.status).toBe('fail');
    expect(result.rules[1]).toMatchObject({ current: 9, min: 10, status: 'failed' });
  });

  it('keeps the subject in progress while a rule can still be met', () => {
    const result = evaluateSubject(bms, { 'FA-TH': 20, SLA: 10 });
    expect(result.complete).toBe(false);
    expect(result.passed).toBe(false);
    expect(result.definitelyFailed).toBe(false);
    expect(result.status).toBe('in-progress');
    expect(result.rules[0]).toMatchObject({ status: 'need-more', current: 20, shortfall: 20 });
    expect(result.percentage).toBeCloseTo(30 / 125 * 100, 10);
  });

  it('marks the subject failed early when a rule becomes impossible', () => {
    const result = evaluateSubject(bms, { 'FA-TH': 5, 'SA-TH': 10, SLA: 10 });
    // SLA is satisfied, but the fully entered theory aggregate is 15 < 40.
    expect(result.rules[0]).toMatchObject({ status: 'failed', current: 15 });
    expect(result.rules[1].status).toBe('satisfied');
    expect(result.status).toBe('fail');
    expect(result.failed).toBe(true);
    // An aggregate rule can also be impossible before every component is filled in.
    const theoryImpossible = evaluateSubject(bms, { 'FA-TH': 0, 'SA-TH': 39 });
    expect(theoryImpossible.rules[0].status).toBe('failed');
    const partial = evaluateSubject(CO_SEM1.subjects[0], { 'FA-TH': 5 });
    expect(partial.rules[0].status).toBe('need-more');

    // A partial aggregate entry whose remaining components cannot reach the minimum is impossible.
    const synthetic = withSubject(CO_SEM1, '311302', (s) => ({
      ...s,
      components: s.components.map((c) => (c.key === 'SA-TH' ? { ...c, max: 34 } : c)),
      passRules: s.passRules.map((r) =>
        r.type === 'aggregate_min' ? { ...r, components: ['FA-TH', 'SA-TH'], min: 40 } : r,
      ),
    }));
    const syntheticBms = synthetic.subjects.find((s) => s.id === '311302')!;
    // FA-TH is filled as 5, SA-TH is blank with a maximum of 34: 5 + 34 = 39 < 40.
    const impossible = evaluateSubject(syntheticBms, { 'FA-TH': 5, SLA: 10 });
    expect(impossible.rules[0]).toMatchObject({ status: 'impossible', possible: false, remainingMax: 34 });
    expect(impossible.rules[0].components).toEqual(['FA-TH', 'SA-TH']);
    expect(impossible.status).toBe('fail');
  });

  it('counts invalid inputs without treating them as zero in rule progress', () => {
    const result = evaluateSubject(bms, { 'FA-TH': 'abc', 'SA-TH': 70, SLA: 10 });
    expect(result.invalidComponents).toBe(1);
    expect(result.complete).toBe(false);
    expect(result.rules[0]).toMatchObject({ current: 70, status: 'satisfied' });
    expect(result.passed).toBe(false);
    expect(result.percentage).toBeCloseTo(80 / 125 * 100, 10);
  });

  it('reports not-started when nothing is entered', () => {
    const result = evaluateSubject(bms, {});
    expect(result.status).toBe('not-started');
    expect(result.hasAnyInput).toBe(false);
    expect(result.percentage).toBeNull();
    expect(result.marksObtained).toBe(0);
  });

  it('buildSubjectNeed reports additional marks needed to pass', () => {
    const need = buildSubjectNeed(evaluateSubject(bms, { 'FA-TH': 12 }));
    expect(need.passPossible).toBe(true);
    expect(need.passAdditionalNeeded).toBe(28 + 10);
    expect(need.rules.map((r) => r.shortfall)).toEqual([28, 10]);
    expect(need.rules.map((r) => r.status)).toEqual(['need-more', 'need-more']);

    // Both theory components entered below the aggregate minimum: the rule is definitively failed.
    const failedBoth = buildSubjectNeed(evaluateSubject(bms, { 'FA-TH': 12, 'SA-TH': 20 }));
    expect(failedBoth.passPossible).toBe(false);
    expect(failedBoth.status).toBe('fail');

    const passed = buildSubjectNeed(evaluateSubject(bms, { 'FA-TH': 20, 'SA-TH': 20, SLA: 10 }));
    expect(passed.passed).toBe(true);
    expect(passed.passAdditionalNeeded).toBe(0);

    const impossible = buildSubjectNeed(evaluateSubject(bms, { 'FA-TH': 0, 'SA-TH': 0, SLA: 10 }));
    expect(impossible.passPossible).toBe(false);
    expect(impossible.passAdditionalNeeded).toBeNull();
  });

  it('handles a practical-only subject with separate minima (WPC 311002)', () => {
    const wpc = CO_SEM1.subjects.find((s) => s.code === '311002')!;
    expect(wpc.components.map((c) => c.key)).toEqual(['FA-PR', 'SA-PR']);
    expect(evaluateSubject(wpc, { 'FA-PR': 20, 'SA-PR': 20 }).status).toBe('pass');
    expect(evaluateSubject(wpc, { 'FA-PR': 19, 'SA-PR': 50 }).status).toBe('fail');
    expect(evaluateSubject(wpc, { 'FA-PR': 50, 'SA-PR': 19 }).status).toBe('fail');
    expect(evaluateSubject(wpc, { 'FA-PR': 20 }).status).toBe('in-progress');
  });
});

describe('elective groups — exactly one option, marks preserved', () => {
  const group = CO_SEM5.electiveGroups[0];
  const [first, second, third] = group.options;

  it('fixture has three elective options with a canonical group label', () => {
    expect(group.id).toBe('group-1');
    expect(group.choose).toBe(1);
    expect(group.label).toBe('Elective 1');
    expect(group.officialLabel).toContain('Any - One');
    expect(group.options).toHaveLength(3);
  });

  it('requires a valid selection before the option counts', () => {
    const none = evaluateElectiveGroup(group, {});
    expect(none.missing).toBe(true);
    expect(none.selectedOptionId).toBeNull();

    const bogus = evaluateElectiveGroup(group, { selections: { 'group-1': 'not-a-code' } });
    expect(bogus.missing).toBe(true);
    expect(bogus.requestedOptionId).toBe('not-a-code');
    expect(bogus.selectedOptionId).toBeNull();
  });

  it('preserves every option’s marks when switching the selected option', () => {
    const input: CalculatorInput = {
      selections: { 'group-1': first.id },
      marks: {
        [first.id]: { 'FA-TH': 30, 'SA-TH': 40, 'FA-PR': 10, 'SA-PR': 10 },
        [second.id]: { 'FA-TH': 20, 'SA-TH': 20, 'FA-PR': 20, 'SA-PR': 15 },
        [third.id]: { 'FA-TH': 10, 'SA-TH': 30, 'FA-PR': 25, 'SA-PR': 25 },
      },
    };

    const evalFirst = evaluateSemester(CO_SEM5, input);
    expect(evalFirst.selectedSubjects).toHaveLength(CO_SEM5.subjects.length + 1);
    expect(evalFirst.electives[0].selectedEvaluation?.subjectId).toBe(first.id);
    expect(evalFirst.electives[0].selectedEvaluation?.marksObtained).toBe(90);

    // Switch to second option WITHOUT touching marks — its earlier marks must still be there.
    const switched: CalculatorInput = {
      ...input,
      selections: { 'group-1': second.id },
    };
    const evalSecond = evaluateSemester(CO_SEM5, switched);
    expect(evalSecond.electives[0].selectedEvaluation?.subjectId).toBe(second.id);
    expect(evalSecond.electives[0].selectedEvaluation?.marksObtained).toBe(75);

    // Switching back restores the first option's marks too.
    const back = evaluateSemester(CO_SEM5, { ...input, selections: { 'group-1': first.id } });
    expect(back.electives[0].selectedEvaluation?.marksObtained).toBe(90);
  });

  it('reports missing selections and withholds percentage until all groups are chosen', () => {
    const input: CalculatorInput = {
      marks: { [CO_SEM5.subjects[0].id]: fullMarksFor(CO_SEM5.subjects[0]) },
    };
    const evaluation = evaluateSemester(CO_SEM5, input);
    expect(evaluation.allElectivesSelected).toBe(false);
    expect(evaluation.missingSelections).toEqual(['group-1']);
    expect(evaluation.percentage).toBeNull();
    expect(evaluation.complete).toBe(false);
    expect(evaluation.status).toBe('incomplete');
    expect(evaluation.selectedSubjects).toHaveLength(CO_SEM5.subjects.length);
    // Compulsory maxima only; the unselected elective's 150 marks are not yet counted.
    expect(evaluation.selectedMaximumMarks).toBe(CO_SEM5.totalMaximumMarks - 150);
    expect(evaluation.semesterMaximumMarks).toBe(CO_SEM5.totalMaximumMarks);
  });

  it('uses one option in the denominator and reconciles with the official total', () => {
    const input = fullMarks(CO_SEM5, { 'group-1': second.id });
    const evaluation = evaluateSemester(CO_SEM5, input);
    expect(evaluation.allElectivesSelected).toBe(true);
    expect(evaluation.selectedMaximumMarks).toBe(CO_SEM5.totalMaximumMarks);
    expect(evaluation.selectedMaximumMarks).toBe(850);
    expect(evaluation.totalCredits).toBe(20);
    expect(evaluation.marksObtained).toBe(850);
    expect(evaluation.percentage).toBe(100);
    expect(evaluation.complete).toBe(true);
    expect(evaluation.allSubjectsPassed).toBe(true);
    expect(evaluation.status).toBe('pass');
    expect(evaluation.classification).toMatchObject({ status: 'pass', bandId: 'distinction', passed: true });
  });

  it('excludes unselected option marks from the total', () => {
    const input = fullMarks(CO_SEM5, { 'group-1': first.id });
    // Enter full marks for an unselected option — it must be ignored entirely.
    input.marks![second.id] = fullMarksFor(second);
    input.marks![third.id] = fullMarksFor(third);
    const evaluation = evaluateSemester(CO_SEM5, input);
    expect(evaluation.marksObtained).toBe(850);
    expect(evaluation.validComponents).toBe(evaluation.totalComponents);
    expect(evaluation.selectedSubjects.map((s) => s.subjectId)).not.toContain(second.id);
  });
});

describe('evaluateSemester — status, bands and configurable thresholds', () => {
  const allPassInput = (): CalculatorInput => {
    const input = fullMarks(CO_SEM1);
    // Reduce one subject to exactly its pass boundaries to avoid a perfect 100% fixture.
    input.marks!['311302'] = { 'FA-TH': 20, 'SA-TH': 20, SLA: 10 };
    return input;
  };

  it('passes K-Scheme CO Sem 1 when every subject meets its official rules', () => {
    const evaluation = evaluateSemester(CO_SEM1, allPassInput());
    expect(evaluation.complete).toBe(true);
    expect(evaluation.status).toBe('pass');
    expect(evaluation.subjectsPassed).toBe(7);
    expect(evaluation.subjectsFailed).toBe(0);
    expect(evaluation.marksObtained).toBe(850 - 125 + 50);
    expect(evaluation.percentage).toBeCloseTo((775 / 850) * 100, 10);
    expect(evaluation.classification.bandId).toBe('distinction');
    expect(evaluation.classification.reason).toBe('passed');
  });

  it('fails overall when a single subject fails even if the percentage is high', () => {
    const input = allPassInput();
    input.marks!['311302'] = { 'FA-TH': 30, 'SA-TH': 70, SLA: 9 };
    const evaluation = evaluateSemester(CO_SEM1, input);
    expect(evaluation.complete).toBe(true);
    expect(evaluation.percentage).toBeGreaterThan(75);
    expect(evaluation.status).toBe('fail');
    expect(evaluation.allSubjectsPassed).toBe(false);
    expect(evaluation.subjectsFailed).toBe(1);
    expect(evaluation.classification).toMatchObject({
      status: 'fail',
      bandId: 'fail',
      reason: 'subject-fail',
      anySubjectFailed: true,
    });
  });

  it('reports incomplete until every component is valid', () => {
    const input = allPassInput();
    delete input.marks!['311302'].SLA;
    const evaluation = evaluateSemester(CO_SEM1, input);
    expect(evaluation.complete).toBe(false);
    expect(evaluation.status).toBe('incomplete');
    expect(evaluation.remainingComponents).toBe(1);
    expect(evaluation.classification).toMatchObject({ status: 'incomplete', bandId: null });
  });

  it('is complete but below a custom pass band when subject rules pass', () => {
    const evaluation = evaluateSemester(CO_SEM1, allPassInput(), {
      distinction: 95,
      first: 92,
      second: 91,
      pass: 91.5,
    });
    // Invalid ordering falls back to defaults.
    expect(evaluation.percentage).toBeCloseTo((775 / 850) * 100, 10);
    expect(evaluation.classification.bandId).toBe('distinction');

    const highBar = evaluateSemester(CO_SEM1, allPassInput(), {
      distinction: 100,
      first: 99,
      second: 98,
      pass: 97,
    });
    expect(highBar.thresholds.pass).toBe(97);
    expect(highBar.status).toBe('pass');
    expect(highBar.classification).toMatchObject({ status: 'pass', bandId: 'fail', reason: 'below-configured-pass-band' });
  });

  it('respects custom thresholds at boundaries', () => {
    const input = allPassInput();
    // 775/850 = 91.176%.
    const custom = evaluateSemester(CO_SEM1, input, { distinction: 95, first: 90, second: 80, pass: 40 });
    expect(custom.classification.bandId).toBe('first');
    expect(custom.thresholds).toEqual({ distinction: 95, first: 90, second: 80, pass: 40 });
  });

  it('rejects non-integer input for a component and keeps the semester incomplete', () => {
    const input = allPassInput();
    input.marks!['311303'] = { 'FA-TH': 30, 'SA-TH': 70, 'FA-PR': '10.5', SLA: 25 };
    const evaluation = evaluateSemester(CO_SEM1, input);
    expect(evaluation.invalidComponents).toBe(1);
    expect(evaluation.complete).toBe(false);
    expect(evaluation.status).toBe('incomplete');
  });

  it('evaluates F-Scheme datasets with the same engine', () => {
    const input = fullMarks(F_PCO_SEM3);
    const evaluation = evaluateSemester(F_PCO_SEM3, input);
    expect(evaluation.complete).toBe(true);
    expect(evaluation.status).toBe('pass');
    expect(evaluation.marksObtained).toBe(F_PCO_SEM3.totalMaximumMarks);
    expect(evaluation.percentage).toBe(100);
  });

  it('treats an all-zero entry as complete and failing, not as blank', () => {
    const zeros: CalculatorInput = { marks: {} };
    for (const s of CO_SEM1.subjects) {
      zeros.marks![s.id] = Object.fromEntries(s.components.map((c) => [c.key, 0]));
    }
    const evaluation = evaluateSemester(CO_SEM1, zeros);
    expect(evaluation.complete).toBe(true);
    expect(evaluation.hasAnyInput).toBe(true);
    expect(evaluation.status).toBe('fail');
    expect(evaluation.percentage).toBe(0);
    expect(evaluation.classification.bandId).toBe('fail');
  });
});

describe('evaluateTarget — "What do I need?" mode', () => {
  it('computes the minimum integer marks with ceiling', () => {
    // 850 * 75% = 637.5 -> 638.
    const analysis = evaluateTarget(CO_SEM1, { marks: {}, selections: {} }, 75);
    expect(analysis).not.toBeNull();
    expect(analysis!.targetMarks).toBe(638);
    expect(analysis!.marksNeeded).toBe(638);
    expect(analysis!.remainingMarks).toBe(850);
    expect(analysis!.achievable).toBe(true);
    expect(analysis!.alreadyReached).toBe(false);
    expect(analysis!.remainingComponents).toHaveLength(21);
    // With every other component full (820 marks), FA-TH (max 30) needs at least 638 - 820 = 0.
    expect(analysis!.remainingComponents[0]).toMatchObject({ subjectId: '311302', componentKey: 'FA-TH', max: 30, needIfOthersFull: 0 });
    // A heavier target produces positive per-component hints.
    const ambitious = evaluateTarget(CO_SEM1, { marks: {}, selections: {} }, 100)!;
    expect(ambitious.targetMarks).toBe(850);
    expect(ambitious.remainingComponents.find((c) => c.componentKey === 'FA-TH' && c.subjectId === '311302')!.needIfOthersFull).toBe(30);
    expect(ambitious.remainingComponents.find((c) => c.subjectId === '311305' && c.componentKey === 'FA-PR')!.needIfOthersFull).toBe(50);
  });

  it('rounds targets up for non-terminating percentages', () => {
    // 850 * 60% = 510 exactly; 850 * 33.3% = 283.05 -> 284.
    expect(evaluateTarget(CO_SEM1, { marks: {} }, 60)!.targetMarks).toBe(510);
    expect(evaluateTarget(CO_SEM1, { marks: {} }, 33.3)!.targetMarks).toBe(284);
    // 850 * 0% = 0 -> already reached at zero entered marks.
    const zero = evaluateTarget(CO_SEM1, { marks: {} }, 0)!;
    expect(zero.targetMarks).toBe(0);
    expect(zero.alreadyReached).toBe(true);
    expect(zero.marksNeeded).toBe(0);
  });

  it('tracks remaining marks after partial entry', () => {
    const input: CalculatorInput = { marks: { '311302': { 'FA-TH': 20, 'SA-TH': 30 } } };
    const analysis = evaluateTarget(CO_SEM1, input, 60)!;
    expect(analysis.marksObtained).toBe(50);
    expect(analysis.marksNeeded).toBe(460);
    // Remaining capacity counts only components that have not been validly entered.
    expect(analysis.remainingMarks).toBe(850 - 30 - 70);
    expect(analysis.maxAchievableMarks).toBe(800);
    expect(analysis.remainingComponents).toHaveLength(19);
    expect(analysis.remainingComponents.some((c) => c.componentKey === 'SLA' && c.subjectId === '311302')).toBe(true);
  });

  it('detects an already-reached target', () => {
    const input = fullMarks(CO_SEM1);
    const analysis = evaluateTarget(CO_SEM1, input, 75)!;
    expect(analysis.alreadyReached).toBe(true);
    expect(analysis.marksNeeded).toBe(0);
    expect(analysis.achievable).toBe(true);
    expect(analysis.maxAchievableMarks).toBe(850);
  });

  it('detects an impossible target from remaining marks', () => {
    const input: CalculatorInput = { marks: {} };
    for (const s of CO_SEM1.subjects) {
      input.marks![s.id] = Object.fromEntries(s.components.map((c) => [c.key, 0]));
    }
    // All components entered as zero: nothing remaining.
    const analysis = evaluateTarget(CO_SEM1, input, 40)!;
    expect(analysis.remainingMarks).toBe(0);
    expect(analysis.achievable).toBe(false);
    expect(analysis.marksNeeded).toBe(340);
    expect(analysis.remainingComponents).toHaveLength(0);
  });

  it('uses full maximum regardless of electives but returns null when an elective is not selected', () => {
    // Without selection there is no defined subject set yet.
    expect(evaluateTarget(CO_SEM5, { marks: {} }, 60)).toBeNull();
    const selected = evaluateTarget(CO_SEM5, { marks: {}, selections: { 'group-1': CO_SEM5.electiveGroups[0].options[2].id } }, 75)!;
    expect(selected).not.toBeNull();
    expect(selected.fullMaximumMarks).toBe(850);
    expect(selected.targetMarks).toBe(638);
    // Selected option contributes its components; unselected options do not.
    const optionIds = new Set(CO_SEM5.electiveGroups[0].options.map((o) => o.id));
    const remainingIds = new Set(selected.remainingComponents.map((c) => c.subjectId));
    expect([...remainingIds].filter((id) => optionIds.has(id))).toEqual([CO_SEM5.electiveGroups[0].options[2].id]);
    expect(selected.subjectNeeds).toHaveLength(6);
  });

  it('returns null for invalid target percentages', () => {
    for (const bad of [-1, 100.1, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(evaluateTarget(CO_SEM1, { marks: {} }, bad)).toBeNull();
    }
  });

  it('analyzes subject-level pass needs alongside target needs', () => {
    const input: CalculatorInput = { marks: { '311302': { 'FA-TH': 10 } } };
    const analysis = evaluateTarget(CO_SEM1, input, 50)!;
    const bms = analysis.subjectNeeds.find((s) => s.subjectId === '311302')!;
    expect(bms.passPossible).toBe(true);
    expect(bms.passAdditionalNeeded).toBe(30 + 10); // theory shortfall 30 + SLA minimum 10
    const untaken = analysis.subjectNeeds.find((s) => s.subjectId === '311303')!;
    expect(untaken.status).toBe('not-started');
    expect(untaken.passAdditionalNeeded).toBe(40 + 10 + 10); // theory 40 + FA-PR 10 + SLA 10

    // Entering both theory components below the aggregate minimum fails the subject outright.
    const failed = evaluateTarget(CO_SEM1, { marks: { '311302': { 'FA-TH': 10, 'SA-TH': 15 } } }, 50)!;
    const failedBms = failed.subjectNeeds.find((s) => s.subjectId === '311302')!;
    expect(failedBms.status).toBe('fail');
    expect(failedBms.passPossible).toBe(false);
    expect(failedBms.passAdditionalNeeded).toBeNull();
  });

  it('applies custom thresholds when evaluating target band needs (no throw on invalid thresholds)', () => {
    const analysis = evaluateTarget(CO_SEM1, { marks: {} }, 60, { distinction: 90, first: 60, second: 50, pass: 40 });
    expect(analysis).not.toBeNull();
    expect(analysis!.targetMarks).toBe(510);
  });

  it('computes average needed, best possible and projected percentage', () => {
    const analysis = evaluateTarget(CO_SEM1, { marks: {}, selections: {} }, 75)!;
    expect(analysis.currentPercentage).toBe(0);
    expect(analysis.bestAchievablePercentage).toBe(100);
    expect(analysis.requiredRemainingAverage).toBeCloseTo((638 / 850) * 100, 9);
    expect(analysis.mandatoryPassMarks).toBe(340);
    expect(analysis.passNeedsMoreThanTarget).toBe(false);
    // Target is achievable, so the balanced plan exactly covers the 638 marks needed.
    expect(analysis.plannedMarks).toBe(638);
    expect(analysis.projectedMarks).toBe(638);
    expect(analysis.projectedPercentage).toBeCloseTo((638 / 850) * 100, 9);
    expect(analysis.projectedPercentage).toBeGreaterThanOrEqual(75);

    // Every subject with remaining components gets a plan that respects capacities.
    expect(analysis.subjectPlans).toHaveLength(7);
    let allocated = 0;
    for (const plan of analysis.subjectPlans) {
      expect(plan.allocatedMarks).toBe(plan.components.reduce((sum, c) => sum + c.suggested, 0));
      expect(plan.allocatedMarks).toBeLessThanOrEqual(plan.remainingMarks);
      for (const comp of plan.components) {
        expect(comp.suggested).toBeGreaterThanOrEqual(0);
        expect(comp.suggested).toBeLessThanOrEqual(comp.max);
      }
      expect(plan.projectedMarks).toBe(plan.marksObtained + plan.allocatedMarks);
      allocated += plan.allocatedMarks;
    }
    expect(allocated).toBe(analysis.plannedMarks);
  });

  it('plans official pass minimums before extra target marks', () => {
    // Target 10% needs 85 marks, but clearing every pass rule needs 340 marks.
    const analysis = evaluateTarget(CO_SEM1, { marks: {} }, 10)!;
    expect(analysis.targetMarks).toBe(85);
    expect(analysis.marksNeeded).toBe(85);
    expect(analysis.mandatoryPassMarks).toBe(340);
    expect(analysis.passNeedsMoreThanTarget).toBe(true);
    expect(analysis.plannedMarks).toBe(340);
    expect(analysis.projectedMarks).toBe(340);
    expect(analysis.projectedPercentage).toBeCloseTo(40, 9);

    const planFor = (id: string) => analysis.subjectPlans.find((p) => p.subjectId === id)!;
    const bms = planFor('311302');
    expect(bms.components.map((c) => [c.componentKey, c.suggested])).toEqual([
      ['FA-TH', 12],
      ['SA-TH', 28],
      ['SLA', 10],
    ]);
    expect(planFor('311305').allocatedMarks).toBe(100);
    expect(planFor('311002').allocatedMarks).toBe(40);

    // Each subject that can still pass is allocated at least its pass requirement.
    for (const need of analysis.subjectNeeds) {
      if (need.passPossible && !need.passed && need.passAdditionalNeeded !== null) {
        expect(planFor(need.subjectId).allocatedMarks).toBeGreaterThanOrEqual(need.passAdditionalNeeded);
      }
    }
  });

  it('spreads extra marks proportionally once pass minimums are covered', () => {
    // 50 marks entered; 460 more needed for 60%. Pass rules first (300), then 160 proportional.
    const input: CalculatorInput = { marks: { '311302': { 'FA-TH': 20, 'SA-TH': 30 } } };
    const analysis = evaluateTarget(CO_SEM1, input, 60)!;
    expect(analysis.currentPercentage).toBeCloseTo((50 / 850) * 100, 9);
    expect(analysis.requiredRemainingAverage).toBeCloseTo((460 / 750) * 100, 9);
    expect(analysis.bestAchievablePercentage).toBeCloseTo((800 / 850) * 100, 9);
    expect(analysis.mandatoryPassMarks).toBe(300);
    expect(analysis.passNeedsMoreThanTarget).toBe(false);
    expect(analysis.plannedMarks).toBe(460);
    expect(analysis.projectedPercentage).toBeCloseTo(60, 9);

    const bms = analysis.subjectPlans.find((p) => p.subjectId === '311302')!;
    // Only SLA remains in BMS (25 marks): it must cover its 10-mark minimum and get a share of the extra.
    expect(bms.components.map((c) => c.componentKey)).toEqual(['SLA']);
    expect(bms.components[0].suggested).toBeGreaterThanOrEqual(10);
    expect(bms.components[0].suggested).toBeLessThanOrEqual(25);
    expect(bms.projectedMarks).toBeLessThanOrEqual(bms.totalMaximumMarks);
  });

  it('handles reached, finished and impossible targets without NaN', () => {
    const full = evaluateTarget(CO_SEM1, fullMarks(CO_SEM1), 75)!;
    expect(full.alreadyReached).toBe(true);
    expect(full.requiredRemainingAverage).toBe(0);
    expect(full.mandatoryPassMarks).toBe(0);
    expect(full.passNeedsMoreThanTarget).toBe(false);
    expect(full.plannedMarks).toBe(0);
    expect(full.projectedMarks).toBe(850);
    expect(full.projectedPercentage).toBe(100);
    expect(full.bestAchievablePercentage).toBe(100);
    expect(full.subjectPlans.every((p) => p.components.length === 0 && p.allocatedMarks === 0)).toBe(true);

    // Target 0 with nothing entered is already reached, yet pass rules still need planning.
    const zero = evaluateTarget(CO_SEM1, { marks: {} }, 0)!;
    expect(zero.alreadyReached).toBe(true);
    expect(zero.plannedMarks).toBe(340);
    expect(zero.passNeedsMoreThanTarget).toBe(true);
    expect(zero.projectedPercentage).toBeCloseTo(40, 9);

    // Nothing remaining and target not reached: average needed is undefined (null).
    const zeros: CalculatorInput = { marks: {} };
    for (const s of CO_SEM1.subjects) {
      zeros.marks![s.id] = Object.fromEntries(s.components.map((c) => [c.key, 0]));
    }
    const finished = evaluateTarget(CO_SEM1, zeros, 40)!;
    expect(finished.requiredRemainingAverage).toBeNull();
    expect(finished.mandatoryPassMarks).toBe(0);
    expect(finished.plannedMarks).toBe(0);
    expect(finished.projectedPercentage).toBe(0);
  });

  it('caps an impossible balanced plan at the best achievable marks', () => {
    // Both BMS theory components are 0, so BMS can no longer pass and 100 marks are gone.
    const analysis = evaluateTarget(CO_SEM1, { marks: { '311302': { 'FA-TH': 0, 'SA-TH': 0 } } }, 90)!;
    expect(analysis.achievable).toBe(false);
    expect(analysis.bestAchievablePercentage).toBeCloseTo((750 / 850) * 100, 9);
    expect(analysis.requiredRemainingAverage).toBeCloseTo((765 / 750) * 100, 9);
    // Failed BMS is skipped for pass planning: only the six still-passable subjects count (290).
    expect(analysis.mandatoryPassMarks).toBe(290);
    expect(analysis.mandatoryPassMarks).toBeLessThan(analysis.marksNeeded);
    // The plan fills every remaining component, reaching the best possible result.
    expect(analysis.plannedMarks).toBe(750);
    expect(analysis.projectedMarks).toBe(750);
    expect(analysis.projectedPercentage).toBeCloseTo(analysis.bestAchievablePercentage, 9);
    const bms = analysis.subjectPlans.find((p) => p.subjectId === '311302')!;
    expect(bms.components.map((c) => [c.componentKey, c.suggested])).toEqual([['SLA', 25]]);
  });

  it('reproduces the documented regression example: 525 / 850 at a 75% target', () => {
    // BASIC SCIENCE (311305, 250 max marks) is left blank -> 250 marks remain.
    const marks: NonNullable<CalculatorInput['marks']> = {
      '311302': { 'FA-TH': 30, 'SA-TH': 70, SLA: 25 },
      '311303': { 'FA-TH': 30, 'SA-TH': 70, 'FA-PR': 25, SLA: 25 },
      '311001': { 'FA-PR': 25, 'SA-PR': 25, SLA: 25 },
      '311002': { 'FA-PR': 0, 'SA-PR': 50 },
      '311003': { 'FA-PR': 25, SLA: 0 },
      '311008': { 'FA-PR': 50, 'SA-PR': 50 },
    };
    const analysis = evaluateTarget(CO_SEM1, { marks }, 75)!;
    expect(analysis.marksObtained).toBe(525);
    expect(analysis.currentPercentage).toBeCloseTo(61.76, 2);
    expect(analysis.remainingMarks).toBe(250);
    expect(analysis.targetMarks).toBe(638);
    expect(analysis.targetMarks).toBe(Math.ceil((850 * 75) / 100));
    expect(analysis.marksNeeded).toBe(113);
    expect(analysis.requiredRemainingAverage).toBeCloseTo(45.2, 1);
    expect(analysis.maxAchievableMarks).toBe(775);
    expect(analysis.bestAchievablePercentage).toBeCloseTo(91.18, 2);
    expect(analysis.achievable).toBe(true);
    expect(analysis.alreadyReached).toBe(false);
  });
});

describe('result classification helpers', () => {
  it('uses inclusive default bands: 75/60/50/40', () => {
    expect(DEFAULT_THRESHOLDS).toEqual({ distinction: 75, first: 60, second: 50, pass: 40 });
    expect(classifyPercentage(75)).toBe('distinction');
    expect(classifyPercentage(74.999)).toBe('first');
    expect(classifyPercentage(60)).toBe('first');
    expect(classifyPercentage(59.999)).toBe('second');
    expect(classifyPercentage(50)).toBe('second');
    expect(classifyPercentage(49.999)).toBe('pass');
    expect(classifyPercentage(40)).toBe('pass');
    expect(classifyPercentage(39.999)).toBe('fail');
    expect(classifyPercentage(0)).toBe('fail');
    expect(classifyPercentage(Number.NaN)).toBe('fail');
  });

  it('handles floating point values at exact boundaries', () => {
    // 637.5 / 850 * 100 is exactly 75 mathematically.
    expect(classifyPercentage((637.5 / 850) * 100)).toBe('distinction');
    expect(classifyPercentage((509.999 / 850) * 100)).toBe('second'); // 59.99988%
    expect(classifyPercentage(39.9999999999)).toBe('pass'); // within EPS of 40
    // Float noise within EPS of a boundary is treated as on the boundary.
    expect(classifyPercentage(59.9999999999)).toBe('first');
    // Repeating-decimal values land in the expected band, above the lower boundary.
    expect(classifyPercentage((200 / 3))).toBe('first'); // 66.666…%
    expect(classifyPercentage(100 / 3)).toBe('fail'); // 33.333…%
  });

  it('validates custom threshold order and range', () => {
    expect(validateThresholds({ distinction: 80, first: 65, second: 55, pass: 45 })).toEqual({ valid: true });
    expect(validateThresholds({ distinction: 60, first: 60, second: 50, pass: 40 })).toEqual({ valid: false, error: 'order' });
    expect(validateThresholds({ distinction: 75, first: 50, second: 60, pass: 40 })).toEqual({ valid: false, error: 'order' });
    expect(validateThresholds({ distinction: 101, first: 60, second: 50, pass: 40 })).toEqual({ valid: false, error: 'range' });
    expect(validateThresholds({ distinction: 75, first: 60, second: 50, pass: -1 })).toEqual({ valid: false, error: 'range' });
    expect(validateThresholds({ distinction: Number.NaN, first: 60, second: 50, pass: 40 })).toEqual({ valid: false, error: 'non-numeric' });
    // Zero pass threshold with strictly increasing bands is allowed.
    expect(validateThresholds({ distinction: 75, first: 60, second: 50, pass: 0 })).toEqual({ valid: true });
  });

  it('falls back to defaults for invalid or partial thresholds', () => {
    expect(resolveThresholds(undefined)).toEqual(DEFAULT_THRESHOLDS);
    expect(resolveThresholds({ distinction: 90 })).toEqual({ distinction: 90, first: 60, second: 50, pass: 40 });
    expect(resolveThresholds({ distinction: 30, first: 60, second: 50, pass: 40 })).toEqual(DEFAULT_THRESHOLDS);
  });

  it('orders bands from highest to lowest with fail always at the bottom', () => {
    const bands = getBands({ distinction: 80, first: 65, second: 55, pass: 45 });
    expect(bands.map((b) => b.id)).toEqual(['distinction', 'first', 'second', 'pass', 'fail']);
    expect(bands.map((b) => b.minPercentage)).toEqual([80, 65, 55, 45, 0]);
  });

  it('classifyResult never calls an incomplete result pass or fail', () => {
    expect(classifyResult(99, true, false)).toMatchObject({ status: 'incomplete', bandId: null, passed: false });
    expect(classifyResult(99, false, false)).toMatchObject({ status: 'incomplete', bandId: null, anySubjectFailed: false });
    expect(classifyResult(99, false, true)).toMatchObject({ status: 'fail', bandId: 'fail', reason: 'subject-fail' });
    expect(classifyResult(76, true, true)).toMatchObject({ status: 'pass', bandId: 'distinction', reason: 'passed' });
  });
});

describe('sanitizeMarksForStorage', () => {
  it('drops blanks, trims values and keeps zero as "0"', () => {
    const cleaned = sanitizeMarksForStorage({
      marks: {
        '311302': { 'FA-TH': ' 20 ', 'SA-TH': '', SLA: 0 },
        '311303': { 'FA-TH': '   ' },
        '999999': {},
      },
      selections: { 'group-1': '315321', 'group-2': '' },
    });
    expect(cleaned).toEqual({
      marks: { '311302': { 'FA-TH': '20', SLA: '0' } },
      selections: { 'group-1': '315321' },
    });
  });
});

describe('engine tolerates a synthetic dataset mutation', () => {
  it('evaluates a subject with a single aggregate rule and no separate minima', () => {
    const dataset = withSubject(CO_SEM1, '311302', (s) => ({
      ...s,
      components: s.components.filter((c) => c.key !== 'SLA'),
      passRules: s.passRules.filter((r) => r.type === 'aggregate_min'),
    }));
    const subject = dataset.subjects.find((s) => s.id === '311302')!;
    expect(evaluateSubject(subject, { 'FA-TH': 30, 'SA-TH': 10 }).status).toBe('pass');
    expect(evaluateSubject(subject, { 'FA-TH': 30, 'SA-TH': 9 }).status).toBe('fail');
  });
});

describe('regression fixes for semester percentage, target averages, and pass-rule hints', () => {
  it('returns null semester percentage when no marks are entered', () => {
    const evaluation = evaluateSemester(CO_SEM1, {});
    expect(evaluation.hasAnyInput).toBe(false);
    expect(evaluation.percentage).toBeNull();
  });

  it('includes mandatoryPassMarks in requiredRemainingAverage when target is already reached', () => {
    const marks: NonNullable<CalculatorInput['marks']> = {};
    // Fill all subjects except BMS (311302) to full marks; 725 / 850 = 85.29% >= 40% target.
    for (const s of CO_SEM1.subjects) {
      if (s.code !== '311302') marks[s.id] = fullMarksFor(s);
    }
    const analysis = evaluateTarget(CO_SEM1, { marks }, 40)!;
    expect(analysis.alreadyReached).toBe(true);
    expect(analysis.marksNeeded).toBe(0);
    // BMS needs 40 (theory) + 10 (SLA) = 50 mandatory pass marks out of 125 remaining.
    expect(analysis.mandatoryPassMarks).toBe(50);
    expect(analysis.requiredRemainingAverage).toBeCloseTo((50 / 125) * 100, 10);
  });

  it('accounts for component minima and pass rules in needIfOthersFull', () => {
    const bms = CO_SEM1.subjects.find((s) => s.code === '311302')!;
    const marks: NonNullable<CalculatorInput['marks']> = {};
    for (const s of CO_SEM1.subjects) {
      if (s.code !== '311302') marks[s.id] = fullMarksFor(s);
    }
    // BMS FA-TH = 5, SA-TH (max 70) and SLA (max 25, min 10) are blank.
    marks[bms.id] = { 'FA-TH': 5 };
    const analysis = evaluateTarget(CO_SEM1, { marks }, 40)!;
    const saThNeed = analysis.remainingComponents.find((c) => c.subjectId === bms.id && c.componentKey === 'SA-TH')!;
    const slaNeed = analysis.remainingComponents.find((c) => c.subjectId === bms.id && c.componentKey === 'SLA')!;
    expect(saThNeed.needIfOthersFull).toBe(35);
    expect(slaNeed.needIfOthersFull).toBe(10);
  });

  it('records anySubjectFailed accurately on incomplete evaluations', () => {
    const marks: NonNullable<CalculatorInput['marks']> = {
      '311302': { 'FA-TH': 30, 'SA-TH': 70, SLA: 9 },
    };
    const evaluation = evaluateSemester(CO_SEM1, { marks });
    expect(evaluation.complete).toBe(false);
    expect(evaluation.subjectsFailed).toBe(1);
    expect(evaluation.classification.anySubjectFailed).toBe(true);
  });
});
