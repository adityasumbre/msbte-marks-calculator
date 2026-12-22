'use client';

import { forwardRef } from 'react';
import { useLanguage } from '@/components/Providers';
import type { ComponentKey, SemesterDataset } from '@/types/curriculum';
import type { RuleEvaluation, SemesterEvaluation, SubjectEvaluation } from '@/lib/calculator';
import { formatIsoDate, formatMarks, formatPercentage, todayIso } from '@/lib/format';
import type { TranslationKey } from '@/lib/translations';
import { BAND_LABEL_KEYS, COMPONENT_NAME_KEYS, OVERALL_STATUS_KEYS, describeRule } from './labels';

export interface ResultReportProps {
  dataset: SemesterDataset;
  evaluation: SemesterEvaluation;
}

const INK = '#0f172a';
const INK_SOFT = '#334155';
const MUTED = '#64748b';
const FAINT = '#94a3b8';
const BORDER = '#cbd5e1';
const HAIRLINE = '#e2e8f0';
const PASS_COLOR = '#047857';
const FAIL_COLOR = '#be123c';
const PENDING_COLOR = '#475569';

/** Canonical order of the printed components in the marksheet-style table. */
const COMPONENT_ORDER: ComponentKey[] = ['FA-TH', 'SA-TH', 'FA-PR', 'SA-PR', 'SLA'];

const RULE_STATUS_TEXT: Record<RuleEvaluation['status'], { key: TranslationKey; color: string }> = {
  satisfied: { key: 'calc.rule.satisfied', color: PASS_COLOR },
  'need-more': { key: 'calc.rule.pending', color: '#b45309' },
  failed: { key: 'calc.rule.failed', color: FAIL_COLOR },
  impossible: { key: 'calc.rule.impossible', color: FAIL_COLOR },
};

function subjectStatusDisplay(
  evaluation: SubjectEvaluation,
  t: ReturnType<typeof useLanguage>['t'],
): { text: string; color: string } {
  if (evaluation.passed) return { text: t('calc.report.pass'), color: PASS_COLOR };
  if (evaluation.failed) return { text: t('calc.report.fail'), color: FAIL_COLOR };
  return { text: t('calc.report.incomplete'), color: PENDING_COLOR };
}

function overallStatusColor(status: SemesterEvaluation['status']): string {
  if (status === 'pass') return PASS_COLOR;
  if (status === 'fail') return FAIL_COLOR;
  return PENDING_COLOR;
}

interface ReportRow {
  key: string;
  label?: string;
  evaluation?: SubjectEvaluation;
}

function MetaItem({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-[8px] font-bold uppercase tracking-[0.1em]" style={{ color: MUTED }}>
        {label}
      </dt>
      <dd className="mt-0.5 break-words text-[10.5px] font-bold leading-snug" style={{ color: INK }}>
        {value}
      </dd>
    </div>
  );
}

/**
 * Hidden, A4-width result sheet laid out like an MSBTE Statement of Marks and
 * converted to PNG/PDF by `src/lib/export.ts`. It is always labelled as an
 * unofficial estimate. Uses explicit light colours only so exports look the
 * same in light and dark themes.
 */
export const ResultReport = forwardRef<HTMLDivElement, ResultReportProps>(function ResultReport(
  { dataset, evaluation },
  ref,
) {
  const { t, language } = useLanguage();
  const generated = formatIsoDate(todayIso(), language);
  const bandId = evaluation.classification.bandId;

  const rows: ReportRow[] = [
    ...evaluation.compulsory.map((subjectEval) => ({ key: subjectEval.subjectId, evaluation: subjectEval })),
    ...evaluation.electives.map((groupEval, index) => {
      if (groupEval.selectedEvaluation) {
        return {
          key: groupEval.selectedEvaluation.subjectId,
          label: t('calc.report.electiveLabel', { n: index + 1 }),
          evaluation: groupEval.selectedEvaluation,
        };
      }
      return {
        key: `missing-${groupEval.groupId}`,
        label: `${t('calc.report.electiveLabel', { n: index + 1 })} · ${
          groupEval.label || t('calc.elective.groupFallback', { n: index + 1 })
        }`,
      };
    }),
  ];

  // Only show component columns that actually occur in this semester's subjects.
  const componentKeys = COMPONENT_ORDER.filter((key) =>
    rows.some((row) => row.evaluation?.components.some((comp) => comp.key === key)),
  );
  const componentColumnCount = Math.max(1, componentKeys.length);
  const columnCount = 1 + componentColumnCount + 3;
  const ruleRows = rows.filter(
    (row): row is ReportRow & { evaluation: SubjectEvaluation } =>
      Boolean(row.evaluation) && (row.evaluation?.rules.length ?? 0) > 0,
  );

  const componentWidth = componentKeys.length >= 5 ? 8.5 : 10;

  return (
    <div
      ref={ref}
      aria-hidden="true"
      lang={language}
      className="report-offscreen bg-white px-8 py-7 text-slate-900"
      style={{
        backgroundColor: '#ffffff',
        color: INK,
        fontFamily: 'Arial, Helvetica, sans-serif',
      }}
    >
      {/* Unofficial estimate banner */}
      <div
        className="rounded-md px-3 py-1.5 text-center"
        style={{ border: '1.5px solid #b91c1c', backgroundColor: '#fef2f2' }}
      >
        <p className="text-[10px] font-extrabold uppercase tracking-[0.12em]" style={{ color: '#991b1b' }}>
          {t('calc.report.unofficial')}
        </p>
        <p className="mt-0.5 text-[8.5px] font-medium leading-snug" style={{ color: '#7f1d1d' }}>
          {t('calc.report.unofficialNote')}
        </p>
      </div>

      {/* Brand + estimate stamp */}
      <div className="mt-3 flex items-start justify-between gap-4">
        <div>
          <p className="text-[10px] font-extrabold uppercase tracking-[0.16em]" style={{ color: '#4338ca' }}>
            {t('brand')}
          </p>
          <p className="mt-0.5 text-[8.5px] font-medium" style={{ color: MUTED }}>
            {t('tagline')}
          </p>
        </div>
        <div
          className="shrink-0 rounded-md px-2.5 py-1 text-center"
          style={{ border: '1px solid #d97706', backgroundColor: '#fffbeb' }}
        >
          <p className="text-[8.5px] font-extrabold uppercase tracking-[0.12em]" style={{ color: '#b45309' }}>
            {t('calc.report.estimateBadge')}
          </p>
          <p className="mt-0.5 text-[8px] font-semibold" style={{ color: '#92400e' }}>
            {t('calc.report.notForOfficialUse')}
          </p>
        </div>
      </div>

      {/* Title */}
      <div className="mt-3 text-center">
        <h1 className="text-[22px] font-extrabold uppercase leading-tight tracking-[0.1em]" style={{ color: INK }}>
          {t('calc.report.statementTitle')}
        </h1>
        <div className="mt-1.5 h-[2px] w-full" style={{ backgroundColor: INK }} />
        <div className="mt-[3px] h-px w-full" style={{ backgroundColor: FAINT }} />
        <p className="mt-1.5 text-[9.5px] font-semibold" style={{ color: INK_SOFT }}>
          {dataset.scheme} · {dataset.semesterLabel} · {dataset.academicYear}
        </p>
      </div>

      {/* Programme / scheme metadata */}
      <dl
        className="mt-3 grid grid-cols-2 gap-x-6 gap-y-1.5 rounded-lg px-3.5 py-2.5"
        style={{ border: `1px solid ${HAIRLINE}`, backgroundColor: '#f8fafc' }}
      >
        <MetaItem label={t('calc.report.programme')} value={dataset.programmeOfficialName} />
        <MetaItem label={t('calc.report.schemeLabel')} value={dataset.scheme} />
        <MetaItem label={t('calc.report.branch')} value={`${dataset.branch} (${dataset.branchCode})`} />
        <MetaItem label={t('calc.report.semesterLabel')} value={dataset.semesterLabel} />
        <MetaItem label={t('calc.report.academicYear')} value={dataset.academicYear} />
        <MetaItem label={t('calc.report.generatedLabel')} value={generated} />
      </dl>

      {/* Marks table */}
      <table className="mt-3.5 w-full border-collapse" style={{ tableLayout: 'fixed' }}>
        <colgroup>
          <col />
          {Array.from({ length: componentColumnCount }, (_, index) => (
            <col key={index} style={{ width: `${componentWidth}%` }} />
          ))}
          <col style={{ width: '11%' }} />
          <col style={{ width: '8.5%' }} />
          <col style={{ width: '9.5%' }} />
        </colgroup>
        <thead>
          <tr style={{ backgroundColor: '#f1f5f9' }}>
            <th
              rowSpan={componentKeys.length > 0 ? 2 : 1}
              className="border px-2 py-1.5 text-left align-middle text-[8.5px] font-extrabold uppercase tracking-[0.08em]"
              style={{ borderColor: BORDER, color: INK_SOFT }}
            >
              {t('calc.report.subjectTitle')}
            </th>
            {componentKeys.length > 0 ? (
              <th
                colSpan={componentKeys.length}
                className="border px-1 py-1 text-center text-[8.5px] font-extrabold uppercase tracking-[0.06em]"
                style={{ borderColor: BORDER, color: INK_SOFT }}
              >
                {t('calc.report.componentCols')}
              </th>
            ) : null}
            <th
              rowSpan={componentKeys.length > 0 ? 2 : 1}
              className="border px-1 py-1.5 text-center align-middle text-[8.5px] font-extrabold uppercase tracking-[0.06em]"
              style={{ borderColor: BORDER, color: INK_SOFT }}
            >
              {t('calc.report.total')}
            </th>
            <th
              rowSpan={componentKeys.length > 0 ? 2 : 1}
              className="border px-1 py-1.5 text-center align-middle text-[8.5px] font-extrabold uppercase tracking-[0.06em]"
              style={{ borderColor: BORDER, color: INK_SOFT }}
            >
              {t('calc.report.credits')}
            </th>
            <th
              rowSpan={componentKeys.length > 0 ? 2 : 1}
              className="border px-1 py-1.5 text-center align-middle text-[8.5px] font-extrabold uppercase tracking-[0.06em]"
              style={{ borderColor: BORDER, color: INK_SOFT }}
            >
              {t('calc.report.result')}
            </th>
          </tr>
          {componentKeys.length > 0 ? (
            <tr style={{ backgroundColor: '#f8fafc' }}>
              {componentKeys.map((key) => (
                <th
                  key={key}
                  className="border px-0.5 py-1 text-center text-[8.5px] font-extrabold tracking-[0.02em]"
                  style={{ borderColor: BORDER, color: INK_SOFT }}
                >
                  {key}
                </th>
              ))}
            </tr>
          ) : null}
        </thead>
        <tbody>
          {rows.map((row) => {
            if (!row.evaluation) {
              return (
                <tr key={row.key} style={{ backgroundColor: '#ffffff' }}>
                  <td
                    colSpan={columnCount}
                    className="border px-2 py-1.5 text-[9.5px]"
                    style={{ borderColor: HAIRLINE }}
                  >
                    <span className="font-bold" style={{ color: INK_SOFT }}>
                      {row.label}
                    </span>{' '}
                    <span style={{ color: MUTED }}>— {t('calc.report.notEntered')}</span>
                  </td>
                </tr>
              );
            }

            const subjectEval = row.evaluation;
            const status = subjectStatusDisplay(subjectEval, t);
            return (
              <tr key={row.key} style={{ backgroundColor: '#ffffff' }}>
                <td className="border px-2 py-1.5 align-middle" style={{ borderColor: HAIRLINE }}>
                  {row.label ? (
                    <p
                      className="text-[7.5px] font-extrabold uppercase tracking-[0.08em]"
                      style={{ color: '#4338ca' }}
                    >
                      {row.label}
                    </p>
                  ) : null}
                  <p
                    className="text-[9.5px] font-bold uppercase leading-tight"
                    style={{ color: INK, wordBreak: 'break-word' }}
                  >
                    {subjectEval.title}
                  </p>
                  <p className="mt-0.5 text-[8px] font-semibold" style={{ color: MUTED }}>
                    {subjectEval.code} · {subjectEval.abbr}
                  </p>
                </td>

                {componentKeys.map((key) => {
                  const comp = subjectEval.components.find((c) => c.key === key);
                  if (!comp) {
                    return (
                      <td
                        key={key}
                        className="border px-0.5 py-1.5 text-center align-middle text-[9px]"
                        style={{ borderColor: HAIRLINE, color: '#cbd5e1' }}
                      >
                        —
                      </td>
                    );
                  }
                  return (
                    <td
                      key={key}
                      title={comp.label}
                      className="border px-0.5 py-1.5 text-center align-middle tabular-nums"
                      style={{ borderColor: HAIRLINE }}
                    >
                      {comp.value !== null ? (
                        <>
                          <span className="text-[10px] font-bold" style={{ color: INK }}>
                            {formatMarks(comp.value)}
                          </span>
                          <span className="text-[8px] font-medium" style={{ color: FAINT }}>
                            {' '}
                            / {formatMarks(comp.max)}
                          </span>
                        </>
                      ) : (
                        <span className="text-[9px] font-medium" style={{ color: FAINT }}>
                          — / {formatMarks(comp.max)}
                        </span>
                      )}
                    </td>
                  );
                })}

                <td
                  className="border px-1 py-1.5 text-center align-middle tabular-nums"
                  style={{ borderColor: HAIRLINE }}
                >
                  {subjectEval.hasAnyInput ? (
                    <>
                      <span className="text-[10px] font-extrabold" style={{ color: INK }}>
                        {formatMarks(subjectEval.marksObtained)}
                      </span>
                      <span className="text-[8px] font-semibold" style={{ color: FAINT }}>
                        {' '}
                        / {formatMarks(subjectEval.totalMaximumMarks)}
                      </span>
                    </>
                  ) : (
                    <span className="text-[9px] font-medium" style={{ color: FAINT }}>
                      — / {formatMarks(subjectEval.totalMaximumMarks)}
                    </span>
                  )}
                </td>

                <td
                  className="border px-1 py-1.5 text-center align-middle text-[9.5px] font-semibold tabular-nums"
                  style={{ borderColor: HAIRLINE, color: INK_SOFT }}
                >
                  {subjectEval.credits}
                </td>

                <td
                  className="border px-1 py-1.5 text-center align-middle text-[8px] font-extrabold uppercase leading-tight tracking-wide"
                  style={{ borderColor: HAIRLINE, color: status.color }}
                >
                  {status.text}
                </td>
              </tr>
            );
          })}
        </tbody>
        <tfoot>
          <tr style={{ backgroundColor: '#f1f5f9' }}>
            <td
              colSpan={1 + componentColumnCount}
              className="border px-2 py-1.5 text-[9px] font-extrabold uppercase tracking-[0.08em]"
              style={{ borderColor: BORDER, color: INK }}
            >
              {t('calc.report.semesterTotal')}
            </td>
            <td
              className="border px-1 py-1.5 text-center align-middle tabular-nums"
              style={{ borderColor: BORDER }}
            >
              <span className="text-[10px] font-extrabold" style={{ color: INK }}>
                {formatMarks(evaluation.marksObtained)}
              </span>
              <span className="text-[8px] font-semibold" style={{ color: MUTED }}>
                {' '}
                / {formatMarks(evaluation.semesterMaximumMarks)}
              </span>
            </td>
            <td
              className="border px-1 py-1.5 text-center align-middle text-[10px] font-extrabold tabular-nums"
              style={{ borderColor: BORDER, color: INK }}
            >
              {evaluation.totalCredits}
            </td>
            <td
              className="border px-1 py-1.5 text-center align-middle text-[8px] font-extrabold uppercase leading-tight tracking-wide"
              style={{ borderColor: BORDER, color: overallStatusColor(evaluation.status) }}
            >
              {t(OVERALL_STATUS_KEYS[evaluation.status])}
            </td>
          </tr>
        </tfoot>
      </table>

      {/* Component key legend */}
      {componentKeys.length > 0 ? (
        <p className="mt-1.5 text-[8px] leading-snug" style={{ color: MUTED }}>
          <span className="font-bold" style={{ color: INK_SOFT }}>
            {t('calc.report.legendLabel')}:
          </span>{' '}
          {componentKeys.map((key, index) => (
            <span key={key}>
              {index > 0 ? ' · ' : ''}
              <span className="font-bold" style={{ color: INK_SOFT }}>
                {key}
              </span>{' '}
              = {t(COMPONENT_NAME_KEYS[key])}
            </span>
          ))}
        </p>
      ) : null}

      {/* Totals band */}
      <div className="mt-2.5 grid grid-cols-5 gap-2">
        <div className="rounded-md px-2 py-1.5" style={{ border: `1px solid ${BORDER}`, backgroundColor: '#f8fafc' }}>
          <p className="text-[7.5px] font-bold uppercase tracking-[0.08em]" style={{ color: MUTED }}>
            {t('calc.report.percentage')}
          </p>
          <p className="mt-0.5 text-[13px] font-extrabold tabular-nums" style={{ color: INK }}>
            {formatPercentage(evaluation.percentage, 2)}
          </p>
        </div>
        <div className="rounded-md px-2 py-1.5" style={{ border: `1px solid ${BORDER}`, backgroundColor: '#f8fafc' }}>
          <p className="text-[7.5px] font-bold uppercase tracking-[0.08em]" style={{ color: MUTED }}>
            {t('calc.report.result')}
          </p>
          <p
            className="mt-0.5 text-[13px] font-extrabold"
            style={{ color: overallStatusColor(evaluation.status) }}
          >
            {t(OVERALL_STATUS_KEYS[evaluation.status])}
          </p>
        </div>
        <div className="rounded-md px-2 py-1.5" style={{ border: `1px solid ${BORDER}`, backgroundColor: '#f8fafc' }}>
          <p className="text-[7.5px] font-bold uppercase tracking-[0.08em]" style={{ color: MUTED }}>
            {t('calc.report.band')}
          </p>
          <p className="mt-0.5 text-[13px] font-extrabold" style={{ color: INK }}>
            {bandId ? t(BAND_LABEL_KEYS[bandId]) : '—'}
          </p>
        </div>
        <div className="rounded-md px-2 py-1.5" style={{ border: `1px solid ${BORDER}`, backgroundColor: '#f8fafc' }}>
          <p className="text-[7.5px] font-bold uppercase tracking-[0.08em]" style={{ color: MUTED }}>
            {t('calc.report.totalCredits')}
          </p>
          <p className="mt-0.5 text-[13px] font-extrabold tabular-nums" style={{ color: INK }}>
            {evaluation.totalCredits}
          </p>
        </div>
        <div className="rounded-md px-2 py-1.5" style={{ border: `1px solid ${BORDER}`, backgroundColor: '#f8fafc' }}>
          <p className="text-[7.5px] font-bold uppercase tracking-[0.08em]" style={{ color: MUTED }}>
            {t('calc.report.componentsEntered')}
          </p>
          <p className="mt-0.5 text-[13px] font-extrabold tabular-nums" style={{ color: INK }}>
            {t('calc.report.componentsValue', {
              valid: evaluation.validComponents,
              total: evaluation.totalComponents,
            })}
          </p>
        </div>
      </div>

      {/* Official pass-rule check */}
      <div className="mt-3.5">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
          <h2 className="text-[10px] font-extrabold uppercase tracking-[0.1em]" style={{ color: INK }}>
            {t('calc.report.passRulesHeading')}
          </h2>
          <p className="text-[8px] font-medium" style={{ color: MUTED }}>
            {t('calc.report.blankNote')}
          </p>
        </div>
        <p className="mt-0.5 text-[8.5px] leading-snug" style={{ color: MUTED }}>
          {t('calc.report.passRulesDesc')}
        </p>

        {ruleRows.length > 0 ? (
          <div className="mt-2 grid grid-cols-2 gap-1.5">
            {ruleRows.map((row) => {
              const subjectEval = row.evaluation;
              const status = subjectStatusDisplay(subjectEval, t);
              return (
                <div
                  key={row.key}
                  className="rounded-md px-2 py-1.5"
                  style={{ border: `1px solid ${HAIRLINE}`, backgroundColor: '#f8fafc' }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[9px] font-extrabold" style={{ color: INK }}>
                      {subjectEval.abbr}{' '}
                      <span className="font-semibold" style={{ color: MUTED }}>
                        · {subjectEval.code}
                      </span>
                    </p>
                    <span
                      className="text-[8px] font-extrabold uppercase tracking-wide"
                      style={{ color: status.color }}
                    >
                      {status.text}
                    </span>
                  </div>
                  <ul className="mt-0.5 space-y-0.5">
                    {subjectEval.rules.map((rule) => {
                      const statusInfo = RULE_STATUS_TEXT[rule.status];
                      return (
                        <li
                          key={rule.rule.id}
                          className="text-[8.5px] leading-snug"
                          style={{ color: '#475569' }}
                        >
                          {describeRule(rule.rule, t)} —{' '}
                          <span className="font-bold" style={{ color: statusInfo.color }}>
                            {t(statusInfo.key)}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="mt-2 text-[8.5px] font-medium" style={{ color: MUTED }}>
            {t('calc.report.noRules')}
          </p>
        )}
      </div>

      {/* Footer */}
      <div
        className="mt-3.5 space-y-0.5 pt-2.5 text-[8px] leading-relaxed"
        style={{ borderTop: `1px solid ${BORDER}`, color: MUTED }}
      >
        <p className="font-semibold" style={{ color: '#475569' }}>
          {t('calc.report.source', { locator: `${dataset.source.documentTitle} · ${dataset.source.locator}` })}
        </p>
        <p>{t('calc.report.footerNote')}</p>
        <p>{t('calc.report.disclaimer')}</p>
        <p className="font-semibold" style={{ color: '#475569' }}>
          {t('brand')} · {dataset.schemeShortName}-Scheme · {dataset.branchCode} · {dataset.semesterLabel}
        </p>
      </div>
    </div>
  );
});
