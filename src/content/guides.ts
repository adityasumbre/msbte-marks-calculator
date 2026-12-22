/**
 * Original educational guides for MSBTE diploma students.
 *
 * Academic statements in these guides are limited to what is verifiable in the
 * official scheme tables bundled with this project (373 verified datasets,
 * 2,564 subject rows). Nothing about pass rules, grading or assessment is
 * invented. Where MSBTE rules can vary by subject or revision, the text says so
 * and points students to the official curriculum portal.
 */

export interface GuideTable {
  head: string[];
  rows: string[][];
}

export interface GuideSection {
  heading?: string;
  paragraphs?: string[];
  bullets?: string[];
  table?: GuideTable;
  callout?: string;
}

export interface Guide {
  slug: string;
  title: string;
  metaTitle: string;
  description: string;
  excerpt: string;
  readMinutes: number;
  updated: string;
  sections: GuideSection[];
}

const OFFICIAL_PORTAL = 'https://econtent.msbte.edu.in/curriculum_search/';

export const GUIDES: Guide[] = [
  {
    slug: 'how-to-calculate-msbte-percentage',
    title: 'How to Calculate MSBTE Diploma Percentage',
    metaTitle: 'How to Calculate MSBTE Diploma Percentage (Step-by-Step)',
    description:
      'Learn the formula for calculating MSBTE diploma percentage from your semester marks, with a worked example, elective handling and the mistakes to avoid.',
    excerpt:
      'The exact formula, a worked example and how elective subjects affect your MSBTE semester percentage.',
    readMinutes: 5,
    updated: '19 December 2026',
    sections: [
      {
        paragraphs: [
          'Your MSBTE semester percentage is simply the total marks you have scored divided by the total maximum marks for that semester, multiplied by 100. The important part is making sure both numbers are taken from the official scheme table for your programme and semester — not from a rough guess.',
        ],
      },
      {
        heading: 'The percentage formula',
        paragraphs: ['Use this formula for any semester:'],
        callout: 'Percentage = (Total marks obtained ÷ Total maximum marks) × 100',
      },
      {
        heading: 'Step-by-step method',
        paragraphs: ['Follow these five steps:'],
        bullets: [
          'Identify your scheme, programme (branch) and semester from your institute or the official MSBTE curriculum portal.',
          'Write down the marks you scored in every assessment component for every subject — for example FA-TH, SA-TH, FA-PR and SA-PR.',
          'Add the marks of all selected subjects. If your semester has an elective group, include only the option you actually chose.',
          'Find the official total maximum marks printed in the total row of your scheme table. This is the denominator.',
          'Divide your total marks by the total maximum marks and multiply by 100. Round the answer to two decimal places.',
        ],
      },
      {
        heading: 'Worked example',
        paragraphs: [
          'Suppose a K-Scheme Computer Engineering Semester 3 student has an official semester maximum of 850 marks (including the chosen elective) and scores 680 marks in total.',
        ],
        callout: '680 ÷ 850 × 100 = 80.00%',
        table: {
          head: ['Item', 'Value'],
          rows: [
            ['Total marks obtained', '680'],
            ['Official semester maximum', '850'],
            ['Calculation', '680 ÷ 850 × 100'],
            ['Semester percentage', '80.00%'],
          ],
        },
      },
      {
        heading: 'How electives affect the percentage',
        paragraphs: [
          'Elective groups are counted once, using the option you selected. The official semester total already includes one option per elective group, so do not add the marks of choices you did not take. Adding two options from the same group would inflate both your marks and the maximum and give a misleading percentage.',
        ],
      },
      {
        heading: 'Common mistakes to avoid',
        bullets: [
          'Using only the theory marks and forgetting practical or SLA components.',
          'Using the wrong maximum marks — different semesters and programmes can have different totals.',
          'Averaging the percentages of individual subjects instead of dividing total marks by total maximum marks.',
          'Treating the percentage bands in a calculator as the official MSBTE classification.',
        ],
      },
      {
        heading: 'Try it with your own marks',
        paragraphs: [
          'Our MSBTE Marks Calculator applies the official component maxima and pass rules automatically. Choose your scheme, programme and semester on the home page and enter your marks — everything is calculated on your device.',
        ],
      },
    ],
  },
  {
    slug: 'msbte-k-scheme-passing-criteria',
    title: 'MSBTE K Scheme Passing Criteria Explained',
    metaTitle: 'MSBTE K Scheme Passing Criteria (Verified Pass Rules)',
    description:
      'Understand the MSBTE K-Scheme passing criteria: theory aggregate minimum, separate practical and SLA minima, and how a subject is marked pass or fail.',
    excerpt:
      'Theory aggregate minimums, separate practical minima and how the calculator decides pass or fail for a K-Scheme subject.',
    readMinutes: 6,
    updated: '19 December 2026',
    sections: [
      {
        paragraphs: [
          'In the K-Scheme, a subject is passed only when every official pass rule printed for that subject is satisfied. Passing the theory paper alone is not always enough: practical and SLA components can carry their own separate minimum marks.',
        ],
      },
      {
        heading: 'What a K-Scheme subject contains',
        paragraphs: [
          'Across the verified K-Scheme scheme tables, assessment is broken into components with fixed maximum marks:',
        ],
        table: {
          head: ['Component', 'Meaning', 'Maximum in verified tables'],
          rows: [
            ['FA-TH', 'Formative Assessment – Theory (internal)', '30'],
            ['SA-TH', 'Summative Assessment – Theory (end-semester exam)', '70'],
            ['FA-PR', 'Formative Assessment – Practical', 'Varies (25, 50, 75 or 100)'],
            ['SA-PR', 'Summative Assessment – Practical', 'Varies (25, 50 or 100)'],
            ['SLA', 'Self Learning Assessment', 'Varies (25, 50 or 100)'],
          ],
        },
      },
      {
        heading: 'Theory passing criterion',
        paragraphs: [
          'Theory is assessed as an aggregate: the FA-TH and SA-TH marks are added together and must reach the minimum printed for the subject. In every verified theory subject in our datasets, FA-TH is out of 30 and SA-TH is out of 70, with an aggregate minimum of 40 marks out of 100.',
        ],
        callout: 'Theory aggregate = FA-TH + SA-TH. Minimum in verified tables: 40 out of 100 (40%).',
      },
      {
        heading: 'Separate practical and SLA minima',
        paragraphs: [
          'Where the official scheme table prints a minimum for a component such as FA-PR, SA-PR or SLA, that component must be passed separately. In the verified datasets, every printed practical/SLA minimum is exactly 40% of that component maximum:',
        ],
        table: {
          head: ['Component maximum', 'Printed minimum', 'Percentage'],
          rows: [
            ['25', '10', '40%'],
            ['50', '20', '40%'],
            ['75', '30', '40%'],
            ['100', '40', '40%'],
          ],
        },
      },
      {
        heading: 'Example: pass or fail?',
        paragraphs: [
          'Consider a subject with FA-TH 30, SA-TH 70, FA-PR 50 (minimum 20) and SA-PR 25 (minimum 10).',
        ],
        table: {
          head: ['Component', 'Marks scored', 'Rule', 'Result'],
          rows: [
            ['FA-TH + SA-TH', '18 + 25 = 43', 'Minimum 40', 'Satisfied'],
            ['FA-PR', '18 out of 50', 'Minimum 20', 'Not satisfied'],
            ['SA-PR', '14 out of 25', 'Minimum 10', 'Satisfied'],
          ],
        },
        callout:
          'Even though theory and SA-PR are cleared, the subject is failed because FA-PR is below its separate minimum.',
      },
      {
        heading: 'When is the whole semester passed?',
        paragraphs: [
          'In this calculator, a semester counts as passed only when every selected subject satisfies all of its official pass rules. If any subject fails a rule, the overall result is shown as fail regardless of the percentage.',
        ],
      },
      {
        heading: 'Always confirm with the official table',
        paragraphs: [
          'Pass rules can differ by subject and can be revised by MSBTE. The values above reflect verified scheme tables retrieved for this project; your subject’s official table on the MSBTE curriculum portal is the final authority. If you spot a discrepancy, please report it through our Contact page.',
        ],
      },
    ],
  },
  {
    slug: 'msbte-grading-system',
    title: 'MSBTE Grading System and Percentage Bands',
    metaTitle: 'MSBTE Grading System – Marks, Percentage and Bands Explained',
    description:
      'How MSBTE marks convert to percentage, what the indicative percentage bands mean, and why we do not publish unverified grade-point conversions.',
    excerpt:
      'How marks become percentages, what Distinction/First/Second/Pass bands mean here, and what we deliberately do not guess.',
    readMinutes: 5,
    updated: '19 December 2026',
    sections: [
      {
        paragraphs: [
          'MSBTE results are reported as subject marks and a semester percentage. Students often also see terms like Distinction, First Class and Pass Class, or ask about grade points. This guide explains what our calculator shows and where the limits are.',
        ],
      },
      {
        heading: 'From marks to percentage',
        paragraphs: [
          'The base measure is the percentage of total marks obtained out of the total maximum marks for the semester. Every subject has official component maxima, and the semester total is printed in the total row of the scheme table.',
        ],
        callout: 'Percentage = (marks obtained ÷ maximum marks) × 100',
      },
      {
        heading: 'Indicative percentage bands',
        paragraphs: [
          'For quick study planning, the calculator shows an indicative band based on your percentage. These thresholds are configurable and are not the official MSBTE result classification:',
        ],
        table: {
          head: ['Indicative band', 'Default threshold'],
          rows: [
            ['Distinction', '75% and above'],
            ['First Class', '60% to below 75%'],
            ['Second Class', '50% to below 60%'],
            ['Pass Class', '40% to below 50%'],
            ['Fail', 'Any subject fails an official pass rule, or percentage is below the pass threshold'],
          ],
        },
        callout:
          'These bands are an indicative display only. Subject pass or fail is decided strictly by the official pass rules in the scheme table.',
      },
      {
        heading: 'What about grade points and CGPA?',
        paragraphs: [
          'Grade-point and CGPA conversions depend on the exact grading scheme notified by MSBTE for your programme and admission year. Those grading tables are not part of the verified scheme data used by this calculator, so we do not publish a grade-point conversion. Providing an unverified conversion could mislead students.',
          'If your institute or the official MSBTE result gives you a grade or grade point, treat that as authoritative.',
        ],
      },
      {
        heading: 'Pass or fail overrides the band',
        paragraphs: [
          'A student can have a percentage above 40% and still fail the semester if one subject misses its separate practical minimum. That is why the calculator checks official pass rules for every subject before showing the overall result.',
        ],
      },
    ],
  },
  {
    slug: 'internal-and-external-marks',
    title: 'Internal and External Marks in MSBTE',
    metaTitle: 'MSBTE Internal and External Marks – FA, SA and SLA Explained',
    description:
      'What FA-TH, SA-TH, FA-PR, SA-PR and SLA mean in MSBTE scheme tables, how internal and external marks are weighted, and how each component is checked for passing.',
    excerpt:
      'FA-TH, SA-TH, FA-PR, SA-PR and SLA decoded — what is internal, what is external, and how each one counts.',
    readMinutes: 5,
    updated: '19 December 2026',
    sections: [
      {
        paragraphs: [
          'MSBTE scheme tables split each subject’s marks into an internal (formative) part and an external (summative) part. Understanding the abbreviations makes it much easier to read your scheme table and enter marks correctly.',
        ],
      },
      {
        heading: 'Component glossary',
        table: {
          head: ['Code', 'Full name', 'Type', 'Typical maximum'],
          rows: [
            ['FA-TH', 'Formative Assessment – Theory', 'Internal', '30'],
            ['SA-TH', 'Summative Assessment – Theory', 'External end-semester exam', '70'],
            ['FA-PR', 'Formative Assessment – Practical', 'Internal', 'Varies'],
            ['SA-PR', 'Summative Assessment – Practical', 'External practical exam', 'Varies'],
            ['SLA', 'Self Learning Assessment', 'Internal/continuous', 'Varies'],
          ],
        },
      },
      {
        heading: 'Internal marks (FA)',
        paragraphs: [
          'Formative Assessment is conducted during the semester by your institute — classroom tests, assignments and practical work. In verified K-Scheme theory subjects, FA-TH carries 30 marks out of the 100-mark theory total.',
        ],
      },
      {
        heading: 'External marks (SA)',
        paragraphs: [
          'Summative Assessment is the end-semester examination. In verified K-Scheme theory subjects, SA-TH carries 70 marks. Theory is passed on the combined FA-TH + SA-TH score, not on the external paper alone.',
        ],
      },
      {
        heading: 'How marking minima work',
        bullets: [
          'Theory: FA-TH + SA-TH are added; the aggregate must meet the printed minimum (40 out of 100 in verified theory subjects).',
          'Practical and SLA: where a minimum is printed for a component, that component must individually reach it. In verified tables this is 40% of the component maximum.',
          'If a component has no printed minimum, it still adds to your total marks but is not a separate pass condition.',
        ],
      },
      {
        heading: 'Reading your own scheme table',
        paragraphs: [
          'Look up your programme and semester on the official MSBTE curriculum portal. Each subject row lists the assessment components, their maxima and any minimum marks; the total row lists the semester maximum and credits. Our calculator uses exactly these values from verified tables.',
        ],
      },
    ],
  },
  {
    slug: 'semester-wise-percentage-calculation',
    title: 'Semester-wise Percentage Calculation for MSBTE',
    metaTitle: 'MSBTE Semester-wise Percentage Calculation (Formula + Example)',
    description:
      'How to calculate percentage for each MSBTE semester separately, why maximum marks differ between semesters, and how to combine semesters correctly.',
    excerpt:
      'Calculate each semester correctly on its own maximum marks — and why you should not average percentages.',
    readMinutes: 4,
    updated: '19 December 2026',
    sections: [
      {
        paragraphs: [
          'Each MSBTE semester is assessed independently and has its own official maximum marks. The maximum can change from semester to semester and from programme to programme, so never assume every semester is out of the same total.',
        ],
      },
      {
        heading: 'Formula for one semester',
        callout: 'Semester percentage = (marks obtained in that semester ÷ that semester’s maximum marks) × 100',
      },
      {
        heading: 'Example across three semesters',
        table: {
          head: ['Semester', 'Marks obtained', 'Maximum', 'Percentage'],
          rows: [
            ['Semester 1', '700', '850', '82.35%'],
            ['Semester 2', '650', '825', '78.79%'],
            ['Semester 3', '680', '850', '80.00%'],
          ],
        },
      },
      {
        heading: 'Do not average percentages',
        paragraphs: [
          'A common mistake is to add the percentages and divide by the number of semesters. That is only correct when every semester has the same maximum marks. When totals differ, average the marks against the combined maximum instead. The guide on diploma final percentage shows that method.',
        ],
      },
      {
        heading: 'Using the all-semester aggregate',
        paragraphs: [
          'The calculator saves each semester’s marks on your device. Open the all-semester aggregate for your programme to see marks entered so far, completed semesters and the combined percentage weighted by official maximum marks.',
        ],
      },
    ],
  },
  {
    slug: 'diploma-final-percentage-calculation',
    title: 'How to Calculate Diploma Final Percentage',
    metaTitle: 'MSBTE Diploma Final Percentage Calculation (Weighted Method)',
    description:
      'Estimate your overall MSBTE diploma percentage by combining all semesters with a mark-weighted formula, with a worked example and important caveats.',
    excerpt:
      'Combine all semesters correctly using a mark-weighted average, with a worked example.',
    readMinutes: 5,
    updated: '19 December 2026',
    sections: [
      {
        paragraphs: [
          'To estimate your overall diploma percentage from several semesters, add up the marks obtained in every semester and divide by the sum of the maximum marks of those semesters. This mark-weighted method gives each semester the weight its official maximum deserves.',
        ],
      },
      {
        heading: 'Formula',
        callout:
          'Final percentage = (Sum of marks obtained in all semesters ÷ Sum of maximum marks of all semesters) × 100',
      },
      {
        heading: 'Worked example',
        table: {
          head: ['Semester', 'Marks obtained', 'Maximum'],
          rows: [
            ['Semester 1', '700', '850'],
            ['Semester 2', '650', '850'],
            ['Semester 3', '680', '850'],
            ['Semester 4', '720', '850'],
            ['Semester 5', '700', '825'],
            ['Semester 6', '740', '825'],
          ],
        },
        paragraphs: ['Total marks obtained = 4,190 and total maximum = 5,050.'],
        callout: '4,190 ÷ 5,050 × 100 = 82.97%',
      },
      {
        heading: 'Important caveats',
        bullets: [
          'This is an arithmetic estimate based on marks. It is not a claim about MSBTE’s official award classification or any weightage policy.',
          'Some programmes have different numbers of semesters or different maximum marks — always use the official totals for your programme.',
          'If your diploma final result uses a specific MSBTE rule (for example, a particular semester weighting), confirm it with your institute.',
        ],
      },
      {
        heading: 'Use the aggregate tool',
        paragraphs: [
          'Our all-semester aggregate applies this mark-weighted calculation automatically from the marks you have saved in each semester calculator on your device.',
        ],
      },
    ],
  },
  {
    slug: 'k-scheme-vs-i-scheme',
    title: 'Difference Between K Scheme and I Scheme',
    metaTitle: 'MSBTE K Scheme vs I Scheme – Key Differences Explained',
    description:
      'Compare MSBTE K-Scheme and I-Scheme: purpose, implementation years, assessment components, and what is verified for this calculator.',
    excerpt:
      'What the K-Scheme and I-Scheme are, how they differ, and which one this calculator currently supports.',
    readMinutes: 5,
    updated: '19 December 2026',
    sections: [
      {
        paragraphs: [
          'MSBTE has used different curriculum schemes over the years. Two names students hear often are K-Scheme and I-Scheme. Here is a clear, verified comparison — including what this calculator can and cannot confirm.',
        ],
      },
      {
        heading: 'Quick comparison',
        table: {
          head: ['Aspect', 'K-Scheme', 'I-Scheme'],
          rows: [
            ['Full name', 'K Scheme (Regular Diploma)', 'I Scheme (AICTE-approved programmes)'],
            ['Main audience', 'Regular diploma students', 'AICTE-approved diploma programmes'],
            ['Implementation note', 'Being implemented progressively from AY 2023-24', 'Official scheme PDFs sampled state “With Effect From Academic Year 2017-18”; later revisions exist'],
            ['Assessment data in this calculator', 'Verified for 57 programmes (326 semester datasets)', 'Not published yet — 52 programme listings inventoried, scanned scheme tables not independently verified'],
          ],
        },
      },
      {
        heading: 'What the K-Scheme is',
        paragraphs: [
          'The K-Scheme is the current regular diploma curriculum, described by MSBTE as NEP-2020 compliant and implemented progressively from academic year 2023-24. Its scheme tables list assessment components such as FA-TH, SA-TH, FA-PR, SA-PR and SLA with explicit maxima and pass rules.',
        ],
      },
      {
        heading: 'What the I-Scheme is',
        paragraphs: [
          'The I-Scheme covers AICTE-approved programmes and has been in use since around academic year 2017-18, with revisions over time. Its official scheme tables are distributed as PDFs on the MSBTE e-content portal.',
        ],
      },
      {
        heading: 'Key practical differences',
        bullets: [
          'Admission year and programme applicability: K-Scheme is the newer progressive curriculum; I-Scheme applies to AICTE-approved programmes from earlier admission years.',
          'Assessment structure: K-Scheme tables in our verified data use the FA/SA component pattern. Because the I-Scheme PDFs we located are scanned images, we have not published component maxima or pass rules for it.',
          'Calculator support: this site currently publishes verified K-Scheme and F-Scheme data only.',
        ],
      },
      {
        heading: 'Which scheme should you select?',
        paragraphs: [
          'Check your admission year and the scheme printed on your institute’s curriculum or exam documents. If your scheme is I-Scheme, the calculator will not yet show your programme; the general guides on percentage and marking still apply, and you should rely on your official scheme table for pass rules.',
        ],
      },
      {
        heading: 'Official source',
        paragraphs: [
          `You can view scheme tables for all MSBTE schemes on the official curriculum portal: ${OFFICIAL_PORTAL}.`,
        ],
      },
    ],
  },
];

export function getGuide(slug: string): Guide | undefined {
  return GUIDES.find((guide) => guide.slug === slug);
}
