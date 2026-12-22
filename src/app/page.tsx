import type { Metadata } from 'next';
import { HomeClient } from '@/components/HomeClient';
import { SITE_DESCRIPTION, SITE_NAME, getSiteUrl } from '@/lib/site';

export const metadata: Metadata = {
  title: 'MSBTE Marks Calculator — Verified K & F Scheme Semester Calculator',
  description:
    'Choose your MSBTE diploma programme and semester, enter FA-TH, SA-TH, FA-PR, SA-PR and SLA marks, and see official subject pass rules, an indicative band and exactly what you need for your target.',
  alternates: { canonical: '/' },
};

const APP_JSON_LD = {
  '@context': 'https://schema.org',
  '@type': 'WebApplication',
  name: SITE_NAME,
  url: `${getSiteUrl()}/`,
  description: SITE_DESCRIPTION,
  applicationCategory: 'EducationalApplication',
  operatingSystem: 'Any (web browser)',
  browserRequirements: 'Requires JavaScript. Works offline after first visit.',
  isAccessibleForFree: true,
  offers: {
    '@type': 'Offer',
    price: '0',
    priceCurrency: 'INR',
  },
  featureList: [
    'MSBTE K-Scheme and F-Scheme semester marks calculator',
    'Subject pass/fail based on official pass rules',
    'Percentage and indicative performance band',
    'Target percentage planning',
    'All-semester aggregate percentage',
    'PDF and image result export',
    'English and Marathi interface',
  ],
};

export default function HomePage() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(APP_JSON_LD) }} />
      <HomeClient />
    </>
  );
}
