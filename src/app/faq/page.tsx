import Link from 'next/link';
import type { Metadata } from 'next';
import { PageShell } from '@/components/PageShell';
import { CONTACT_EMAIL } from '@/lib/site';

export const metadata: Metadata = {
  title: 'Frequently Asked Questions',
  description:
    'Answers to common questions about the MSBTE Marks Calculator: how percentage is calculated, what FA-TH and SA-PR mean, which schemes are supported and whether results are official.',
  alternates: { canonical: '/faq/' },
};

interface QA {
  q: string;
  a: string;
}

const FAQS: QA[] = [
  {
    q: 'What is the MSBTE Marks Calculator?',
    a: 'It is a free browser-based tool that helps MSBTE diploma students estimate their semester percentage and subject-wise pass/fail status. You select your scheme, programme and semester, then enter your component marks. Everything is calculated on your device.',
  },
  {
    q: 'Is this an official MSBTE website?',
    a: 'No. This is an independent educational resource. It is not affiliated with, authorised by or endorsed by MSBTE. Always confirm your official result with your institute and the official MSBTE result portal.',
  },
  {
    q: 'How is the percentage calculated?',
    a: 'The calculator adds the valid marks you enter across all selected subjects and divides that total by the official semester maximum marks for those subjects, then multiplies by 100. For electives, only the option you select is counted, matching how the official semester total counts one option per elective group.',
  },
  {
    q: 'What do FA-TH, SA-TH, FA-PR, SA-PR and SLA mean?',
    a: 'FA-TH is Formative Assessment – Theory, SA-TH is Summative Assessment – Theory, FA-PR is Formative Assessment – Practical, SA-PR is Summative Assessment – Practical, and SLA is the Self Learning Assessment component where the scheme includes it. The maximum marks for each component come from the official scheme table for that subject.',
  },
  {
    q: 'Are the Distinction, First Class and Pass bands official?',
    a: 'No. The percentage bands are indicative and configurable for study planning. They are not the official MSBTE result classification. Whether a subject is passed is decided using the pass rules recorded from the official scheme table for that subject.',
  },
  {
    q: 'Does the calculator save or upload my marks?',
    a: 'Your marks are saved only in your own browser using local storage on your device. They are not uploaded to us. You can clear them at any time with the Reset button or your browser settings.',
  },
  {
    q: 'Which schemes and programmes are supported?',
    a: 'The calculator currently supports verified K-Scheme and F-Scheme semester data for a range of programmes. Only semesters with verified official data are published. Annual-pattern programmes and schemes without verified semester tables are not shown as semesters.',
  },
  {
    q: 'Why can I not find my branch or semester?',
    a: 'The calculator only publishes datasets that have been checked against an official scheme table. If your programme is annual-pattern, newly introduced, or not yet verified, it will not appear. You can still read the general guides on this site for help.',
  },
  {
    q: 'Is the calculator free to use?',
    a: 'Yes. The calculator is free and does not require an account. The site may display advertising to support its running costs.',
  },
  {
    q: 'How do I report an error or suggest a correction?',
    a: 'Email us or use the Contact page with the scheme, programme, semester and subject details. Corrections help keep the tool accurate for every student.',
  },
];

export default function FaqPage() {
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: FAQS.map((item) => ({
      '@type': 'Question',
      name: item.q,
      acceptedAnswer: { '@type': 'Answer', text: item.a },
    })),
  };

  return (
    <PageShell
      eyebrow="Help"
      title="Frequently Asked Questions"
      description="Quick answers about how the calculator works, what the results mean, and how your data is handled."
      breadcrumbs={[{ label: 'FAQ' }]}
      updated="19 December 2026"
    >
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      {FAQS.map((item, index) => (
        <section key={item.q}>
          <h2>{`${index + 1}. ${item.q}`}</h2>
          <p>{item.a}</p>
        </section>
      ))}
      <h2>Still need help?</h2>
      <p>
        Email <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a> or visit the <Link href="/contact/">Contact page</Link>.
      </p>
    </PageShell>
  );
}
