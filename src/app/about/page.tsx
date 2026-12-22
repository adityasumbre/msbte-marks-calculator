import type { Metadata } from 'next';
import { AboutClient } from '@/components/AboutClient';

export const metadata: Metadata = {
  title: 'Method, Coverage & Disclaimer',
  description:
    'How the MSBTE Marks Calculator is built: official curriculum sources, verified K-Scheme and F-Scheme coverage, annual-pattern programmes, elective reconciliation, indicative bands and data validation.',
  alternates: { canonical: '/about/' },
  openGraph: {
    title: 'Method, Coverage & Disclaimer · MSBTE Marks Calculator',
    description:
      'Official data sources, verified coverage, indicative band disclaimer and validation method for the MSBTE Marks Calculator.',
    url: '/about/',
    type: 'website',
  },
};

export default function AboutPage() {
  return <AboutClient />;
}
