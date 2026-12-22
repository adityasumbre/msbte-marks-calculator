import Link from 'next/link';
import type { Metadata } from 'next';
import { PageShell } from '@/components/PageShell';
import { CONTACT_EMAIL } from '@/lib/site';

export const metadata: Metadata = {
  title: 'Privacy Policy',
  description:
    'How MSBTE Marks Calculator handles your data: marks stay in your browser, no account is required, and cookies are only used by optional analytics and advertising if enabled.',
  alternates: { canonical: '/privacy-policy/' },
};

export default function PrivacyPolicyPage() {
  return (
    <PageShell
      eyebrow="Legal"
      title="Privacy Policy"
      description="This policy explains what information this website does and does not collect, how cookies may be used, and the choices you have."
      breadcrumbs={[{ label: 'Privacy Policy' }]}
      updated="19 December 2026"
    >
      <p>
        MSBTE Marks Calculator (&ldquo;we&rdquo;, &ldquo;us&rdquo;, &ldquo;this website&rdquo;) is an independent
        educational tool for MSBTE diploma students. This Privacy Policy describes how information is handled when you
        use the site. By using the site, you agree to this policy.
      </p>

      <h2>1. Information you enter into the calculator</h2>
      <p>
        The marks you type into the calculator (FA-TH, SA-TH, FA-PR, SA-PR and SLA values), your elective choices and
        your display preferences are stored <strong>only in your own browser</strong> using local storage on your
        device. This data is never transmitted to us or to any server operated by us. We cannot see it, and it is not
        linked to your identity.
      </p>
      <p>
        You can remove this data at any time by using the &ldquo;Reset&rdquo; option inside the calculator, or by
        clearing your browser&rsquo;s site data. Because the data lives on your device, it does not follow you to other
        devices or browsers.
      </p>

      <h2>2. Information we do not collect</h2>
      <p>
        We do not require an account, and we do not ask for your name, roll number, enrolment number, college details,
        date of birth or any other personal identifier in order to use the calculator. The calculator works without
        signing in.
      </p>

      <h2>3. Cookies</h2>
      <p>
        The core calculator does not set advertising or tracking cookies. Cookies may be used in the following
        circumstances, and only when the relevant feature is active:
      </p>
      <ul>
        <li>
          <strong>Advertising cookies.</strong> If third-party advertising (for example Google AdSense) is enabled on
          this site, Google and its partners may use cookies to serve ads based on your prior visits to this or other
          websites.
        </li>
        <li>
          <strong>Analytics cookies.</strong> If a privacy-friendly analytics tool is enabled, it may use a small amount
          of anonymous data to count visits. The analytics configuration used here is cookieless by default.
        </li>
      </ul>

      <h2>4. Third-party advertising (Google AdSense)</h2>
      <p>
        This website may display advertising served by third parties, including Google. Third-party vendors, including
        Google, use cookies to serve ads based on a user&rsquo;s prior visits to this website or other websites.
      </p>
      <ul>
        <li>
          Google&rsquo;s use of advertising cookies enables it and its partners to serve ads to you based on your visit
          to this site and/or other sites on the Internet.
        </li>
        <li>
          You may opt out of personalised advertising by visiting{' '}
          <a href="https://www.google.com/settings/ads" target="_blank" rel="noopener noreferrer">
            Google Ads Settings
          </a>
          .
        </li>
        <li>
          You can also opt out of some third-party vendors&rsquo; use of cookies for personalised advertising at{' '}
          <a href="https://www.aboutads.info/choices/" target="_blank" rel="noopener noreferrer">
            aboutads.info
          </a>
          .
        </li>
      </ul>
      <p>
        Where required by law (for example in the European Economic Area, the United Kingdom and Switzerland), a
        consent message is shown before personalised advertising cookies are used, and you can accept or refuse them.
      </p>

      <h2>5. Analytics</h2>
      <p>
        This site may use a lightweight, privacy-friendly analytics service to understand which pages are useful. When
        enabled, it records aggregated information such as page views, referring site, device type and approximate
        country. It is configured to work without cookies and without building a profile of individual visitors. If
        analytics is not enabled, no analytics data is collected at all.
      </p>

      <h2>6. Contact form and email</h2>
      <p>
        If you contact us through the contact form or by email, we receive the information you choose to send (such as
        your email address and message) so that we can reply. We use it only to respond to your enquiry. If the contact
        form is configured to submit to a third-party form service, that service processes the message on our behalf
        under its own privacy terms. If no form service is configured, the form opens your own email application and
        nothing is sent until you choose to send it.
      </p>

      <h2>7. Your choices and rights</h2>
      <ul>
        <li>You can clear calculator data at any time using the Reset button or your browser settings.</li>
        <li>You can block or delete cookies through your browser settings.</li>
        <li>You can opt out of personalised advertising using the Google Ads Settings link above.</li>
        <li>
          Depending on where you live, you may have rights to access, correct or delete personal data, or to object to
          certain processing. To make a request, contact us using the details below.
        </li>
      </ul>

      <h2>8. Children&rsquo;s privacy</h2>
      <p>
        This site is intended for students and the general public. It does not knowingly collect personal information
        from children. The calculator does not require any personal information to function.
      </p>

      <h2>9. Changes to this policy</h2>
      <p>
        We may update this Privacy Policy from time to time. When we do, we will revise the &ldquo;Last updated&rdquo;
        date at the top of this page. Continued use of the site after changes means you accept the updated policy.
      </p>

      <h2>10. Contact</h2>
      <p>
        If you have questions about this Privacy Policy or how your data is handled, email us at{' '}
        <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a> or use the{' '}
        <Link href="/contact/">Contact page</Link>.
      </p>
    </PageShell>
  );
}
