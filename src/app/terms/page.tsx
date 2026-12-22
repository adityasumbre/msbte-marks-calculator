import Link from 'next/link';
import type { Metadata } from 'next';
import { PageShell } from '@/components/PageShell';
import { CONTACT_EMAIL } from '@/lib/site';

export const metadata: Metadata = {
  title: 'Terms and Conditions',
  description:
    'Terms of use for MSBTE Marks Calculator, an independent educational tool. Understand acceptable use, accuracy limits and your responsibilities.',
  alternates: { canonical: '/terms/' },
};

export default function TermsPage() {
  return (
    <PageShell
      eyebrow="Legal"
      title="Terms and Conditions"
      description="Please read these terms carefully before using MSBTE Marks Calculator."
      breadcrumbs={[{ label: 'Terms and Conditions' }]}
      updated="19 December 2026"
    >
      <p>
        These Terms and Conditions (&ldquo;Terms&rdquo;) govern your use of the MSBTE Marks Calculator website and its
        tools (&ldquo;the Service&rdquo;). By accessing or using the Service, you agree to these Terms. If you do not
        agree, please do not use the site.
      </p>

      <h2>1. Independent educational resource</h2>
      <p>
        The Service is an <strong>independent educational resource</strong>. It is not affiliated with, endorsed by,
        authorised by, or operated by the Maharashtra State Board of Technical Education (MSBTE) or any government
        body. &ldquo;MSBTE&rdquo; is used only to describe the curriculum the calculator supports.
      </p>

      <h2>2. No guarantee of accuracy</h2>
      <p>
        The calculator is built from official MSBTE scheme tables that we have reviewed, and we take care to keep the
        data accurate. However, curriculum tables, passing rules and totals can change, and errors or omissions are
        possible. The Service is provided for guidance and study planning only.
      </p>
      <ul>
        <li>
          <strong>Always confirm your official result</strong> with your institute and the official MSBTE result
          portal.
        </li>
        <li>
          The percentage bands shown (Distinction, First Class, Second Class, Pass) are <strong>indicative</strong> and
          configurable. They are not the official MSBTE classification.
        </li>
        <li>
          Whether a subject is passed or failed in this tool is decided by the pass rules recorded from the official
          scheme table for that subject. If the official rule changes, your institute&rsquo;s result is what counts.
        </li>
      </ul>

      <h2>3. Acceptable use</h2>
      <p>You agree to use the Service lawfully and responsibly. You must not:</p>
      <ul>
        <li>attempt to disrupt, overload, scrape at scale, or gain unauthorised access to the Service;</li>
        <li>use the Service to misrepresent results as official MSBTE results;</li>
        <li>copy, republish or redistribute substantial parts of the site without permission;</li>
        <li>use the Service in any way that violates applicable law.</li>
      </ul>

      <h2>4. Intellectual property</h2>
      <p>
        The design, text and original code of the Service are protected by applicable intellectual property laws.
        Official curriculum data belongs to MSBTE and is used for reference. You may use the calculator and read the
        content for personal, non-commercial educational purposes.
      </p>

      <h2>5. Third-party links and advertising</h2>
      <p>
        The Service may contain links to external websites and may display third-party advertising. We do not control
        and are not responsible for the content, policies or practices of third parties. Your interactions with
        advertisers and external sites are between you and those parties.
      </p>

      <h2>6. Availability</h2>
      <p>
        We aim to keep the Service available, but we do not guarantee uninterrupted or error-free access. We may change,
        suspend or discontinue any part of the Service at any time without notice.
      </p>

      <h2>7. Limitation of liability</h2>
      <p>
        To the maximum extent permitted by law, the Service is provided &ldquo;as is&rdquo; and &ldquo;as
        available&rdquo; without warranties of any kind. We are not liable for any loss or damage arising from your use
        of, or reliance on, the Service, including decisions made on the basis of calculated results.
      </p>

      <h2>8. Changes to these Terms</h2>
      <p>
        We may update these Terms from time to time. The revised version takes effect when posted on this page, and the
        &ldquo;Last updated&rdquo; date will change. Continued use of the Service means you accept the updated Terms.
      </p>

      <h2>9. Contact</h2>
      <p>
        Questions about these Terms? Email <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a> or use the{' '}
        <Link href="/contact/">Contact page</Link>.
      </p>
    </PageShell>
  );
}
