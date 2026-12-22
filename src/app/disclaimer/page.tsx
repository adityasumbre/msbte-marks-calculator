import Link from 'next/link';
import type { Metadata } from 'next';
import { PageShell } from '@/components/PageShell';
import { CONTACT_EMAIL } from '@/lib/site';

export const metadata: Metadata = {
  title: 'Disclaimer',
  description:
    'Important disclaimer for MSBTE Marks Calculator: an independent tool, indicative results only, and not an official MSBTE website or result service.',
  alternates: { canonical: '/disclaimer/' },
};

export default function DisclaimerPage() {
  return (
    <PageShell
      eyebrow="Legal"
      title="Disclaimer"
      description="Please read this disclaimer before relying on any result shown by the calculator."
      breadcrumbs={[{ label: 'Disclaimer' }]}
      updated="19 December 2026"
    >
      <h2>Independent website</h2>
      <p>
        MSBTE Marks Calculator is an <strong>independent educational project</strong>. It is not an official website of
        the Maharashtra State Board of Technical Education (MSBTE), and it is not affiliated with, authorised by or
        endorsed by MSBTE, any polytechnic institute, or any government authority. All trademarks and names belong to
        their respective owners.
      </p>

      <h2>Guidance only</h2>
      <p>
        The calculator and the articles on this site are provided for general guidance and study planning. They do not
        constitute an official result, a mark sheet, a certificate, or legal or academic advice. Your official result is
        issued only by MSBTE through your institute and the official result portal.
      </p>

      <h2>Indicative percentage bands</h2>
      <p>
        The performance bands shown by the calculator (such as Distinction, First Class, Second Class and Pass) are{' '}
        <strong>indicative and configurable</strong>. They are not the official MSBTE result classification. Subject
        pass/fail is determined using the pass rules recorded from the official scheme table for each subject.
      </p>

      <h2>Data accuracy</h2>
      <p>
        We build the calculator from official MSBTE curriculum tables and review them carefully. Even so, curricula,
        subject codes, component maxima and passing rules can be revised. We make no warranty that every value is
        current or error-free, and we are not liable for decisions made on the basis of the calculator.
      </p>

      <h2>External links and advertising</h2>
      <p>
        This site may link to official MSBTE pages and may display third-party advertising. External content and
        advertisements are not under our control, and their inclusion does not imply endorsement.
      </p>

      <h2>Contact</h2>
      <p>
        Spotted an error or have a correction? Email <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a> or use the{' '}
        <Link href="/contact/">Contact page</Link>. Corrections are welcome and help keep the tool accurate for everyone.
      </p>
    </PageShell>
  );
}
