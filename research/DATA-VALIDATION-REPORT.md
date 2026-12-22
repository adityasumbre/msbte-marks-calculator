# MSBTE Marks Calculator — Data Validation Report

**Result: PASS** — 373 of 373 indexed datasets loaded; 2564 subject rows (including elective options) validated.

- Official data snapshot / retrieval date: **2026-12-16**
- Validator: `scripts/validate-data.ts` (`npm run validate-data`) with JSON Schema draft 2020-12 via Ajv plus dependency-free logical checks in `src/lib/validation.ts`
- Checks performed: **4064** individual assertions; failures: **0**
- Primary official source: https://econtent.msbte.edu.in/curriculum_search/
- Scheme table endpoint: https://services.msbte.edu.in/scheme_digi/fetch_scheme_api

## 1. Coverage summary

| Scheme | Official programme listings | Verified programmes | Pending / annual-only | Published semester datasets | Status |
| --- | --- | --- | --- | --- | --- |
| K-Scheme | 59 | 57 | 2 | 326 | Verified where semester-based; 2 annual-pattern |
| F-Scheme | 9 | 8 | 1 | 47 | Verified where semester-based; 1 annual-pattern |
| I-Scheme | 52 | 0 | 52 | 0 | Not published — scanned PDFs need verification |
| J-Scheme | 1 | 0 | 1 | 0 | Not published — scanned PDFs need verification |

Totals: **121** official programme-scheme listings identified; **65** verified semester-based programme-schemes; **56** pending programme-schemes (including **3** annual-pattern curricula recorded as `not-available-semester`); **373** semester datasets; **2564** subject rows including elective options (**2204** compulsory + **360** elective options in **114** groups).

## 2. Checks performed

| Check | Assertions passed | Failures |
| --- | --- | --- |
| Inventory copies identical (`research/` and `src/data/`) | 1 | 0 |
| Result-rules configuration (indicative thresholds, ascending, disclaimer) | 5 | 0 |
| Inventory structure, counts and stats reconciliation | 1018 | 0 |
| Dataset files match inventory index (no orphans, no missing files) | 373 | 0 |
| Dataset JSON parses | 373 | 0 |
| JSON Schema (draft 2020-12) | 373 | 0 |
| Logical & arithmetic invariants | 373 | 0 |
| Index metadata consistency (IDs, totals, subject counts) | 746 | 0 |
| Source registry (all verified datasets traced; pending schemes recorded) | 802 | 0 |

### Invariants enforced for every dataset

- Dataset id is `<schemeId>:<branchId>:sem-<semester>` and matches the inventory index entry and file path.
- Every subject has ≥1 assessment component; component maxima sum exactly to the subject `totalMaximumMarks`.
- Every subject has official pass rules: theory subjects carry exactly one aggregate theory minimum covering FA-TH + SA-TH; non-theory subjects carry none; each component with a printed minimum (FA-PR, SA-PR, SLA) carries exactly one matching `component_min` rule, and vice versa.
- Elective groups select exactly one option; all options within a group share the same credits and maximum marks; subject ids/codes are unique across compulsory subjects and all elective options.
- Semester credits and maximum marks recomputed from compulsory subjects + one option per elective group equal the dataset totals and the official Total row (`officialTotals`).
- Source metadata is present and marked verified, with the official scheme API request matching scheme and course code; the source registry points to the same file, totals and retrieval date.
- No unexpected JSON file exists under `public/data/`.

## 3. Dataset profile

| Metric | Value |
| --- | --- |
| Verified semester datasets | 373 |
| Datasets with at least one elective group | 114 |
| Datasets whose computed totals equal the official Total row | 373 / 373 |
| Subject rows including elective options | 2564 |
| Compulsory subjects | 2204 |
| Elective options | 360 |
| Elective groups (all choose = 1) | 114 |
| Elective groups with official "Any - Two/Three" wording reconciled as choose-one | 18 |

## 4. Official-source quirks and scope notes (recorded, not normalised)

- K-Scheme: 21 official table(s) list fewer than 4 compulsory subjects (Sem 4: 1 table(s), e.g. HM with 3 compulsory subject(s), 500 marks / 20 credits; Sem 6: 20 table(s), e.g. MU with 3 compulsory subject(s), 500 marks / 20 credits). They are preserved exactly as published and never padded.
- K-Scheme tables whose official credits differ from the usual 20: DS Sem 5 (19 credits, 825 marks); DS Sem 6 (21 credits, 900 marks). Preserved as printed in the official Total row.
- K-Scheme: DAE (Aeronautical Engineering) officially publishes semesters [1, 2] instead of the typical Semesters 1–6; only officially published semesters are listed.
- K-Scheme: DBT (Bamboo Technology) officially publishes semesters [1, 2] instead of the typical Semesters 1–6; only officially published semesters are listed.
- K-Scheme: EU (Electrical & Electronics (Power System)) officially publishes semesters [1, 2] instead of the typical Semesters 1–6; only officially published semesters are listed.
- K-Scheme: MRT (Manufacturing Technology) officially publishes semesters [1, 2, 3, 4] instead of the typical Semesters 1–6; only officially published semesters are listed.
- K-Scheme: MY (Metallurgical Engineering) officially publishes semesters [1, 2, 3, 4] instead of the typical Semesters 1–6; only officially published semesters are listed.
- F-Scheme: 9 official table(s) list fewer than 4 compulsory subjects (Sem 6: 1 table(s), e.g. PEJ with 3 compulsory subject(s), 500 marks / 13 credits; Sem 7: 7 table(s), e.g. PCO with 3 compulsory subject(s), 500 marks / 14 credits, 525 marks / 14 credits; Sem 8: 1 table(s), e.g. PCE with 3 compulsory subject(s), 650 marks / 15 credits). They are preserved exactly as published and never padded.
- F-Scheme: PEP (Electrical Power System) officially publishes semesters [4, 5, 6, 7, 8] instead of the typical Semesters 3–8; only officially published semesters are listed.
- Annual-pattern curricula recorded as not-available-semester: k-scheme MS (Mining & Mine Surveying); k-scheme MZ (Mining Engineering); f-scheme PMS (Mining & Mine Surveying).
- Inventoried but not published pending verification: i-scheme: 52 programme(s); j-scheme: 1 programme(s). Official source tables are scanned image PDFs; no OCR or inferred values are used.
- 18 elective group(s) carry an official label saying "Any - Three" or "Any - Two"; every one of them is counted as choose-one because the official table Total row reconciles only when one option is counted (373/373 tables reconciled).
- Multi-line official rows (e.g. Basic Science / Applied Science Physics + Chemistry maxima and minima) were summed per the official subject page and scheme Total row; component maxima therefore equal the published aggregated maxima.

## 5. Publishing policy for unverified schemes

- **I-Scheme (AICTE programmes):** all programme listings and official semester subject lists are inventoried (52 programmes), but the linked scheme tables are scanned image PDFs. Assessment components, credits and passing minima were not independently verified, so **no calculator data is published**.
- **J-Scheme (Pharmacy, PH):** the official curriculum is a 99-page scanned PDF. The programme is inventoried as `needs-verification`; **no calculator data is published**.
- **Annual-pattern K/F programmes (MS, MZ, PMS):** recorded with `not-available-semester` and their official annual tables counted; they are not represented as semesters and have no calculator.
- Official subject titles, codes, abbreviations, credits and maxima are preserved exactly as printed (display-only spelling clean-up is limited to programme names; `officialName` keeps the raw text).

## 6. Failures

None. All schema, logical, arithmetic, inventory and source-registry checks passed.

## 7. Reproduce

```bash
npm run validate-data   # validates datasets, inventory, registry, rules and rewrites this report
npm test                # unit tests for calculator engine and validation
```

Raw official HTML tables, programme listings and sample PDFs are archived under `research/raw/`. The generator is `research/build_datasets.py`.
