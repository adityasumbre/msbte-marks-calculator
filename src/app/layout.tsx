import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import './globals.css';
import { Providers } from '@/components/Providers';
import { SiteHeader } from '@/components/SiteHeader';
import { SiteFooter } from '@/components/SiteFooter';
import { PwaRegister } from '@/components/PwaRegister';
import { SkipLink } from '@/components/SkipLink';
import { Analytics } from '@/components/Analytics';
import { AdSenseScript } from '@/components/ads/AdSenseScript';
import { ADSENSE_CLIENT, SITE_DESCRIPTION, SITE_NAME, getSiteUrl } from '@/lib/site';

const SITE_URL = getSiteUrl();

const KEYWORDS = [
  'MSBTE Marks Calculator',
  'MSBTE Percentage Calculator',
  'MSBTE K Scheme Calculator',
  'Diploma Percentage Calculator',
  'MSBTE Passing Criteria',
  'MSBTE K Scheme passing marks',
  'MSBTE semester percentage',
];

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: 'MSBTE Marks Calculator — Verified K & F Scheme Semester Calculator',
    template: '%s · MSBTE Marks Calculator',
  },
  description: SITE_DESCRIPTION,
  keywords: KEYWORDS,
  applicationName: SITE_NAME,
  authors: [{ name: SITE_NAME }],
  creator: SITE_NAME,
  publisher: SITE_NAME,
  category: 'education',
  manifest: '/manifest.webmanifest',
  icons: {
    icon: [
      { url: '/icons/favicon-32.png', sizes: '32x32', type: 'image/png' },
      { url: '/icons/favicon-16.png', sizes: '16x16', type: 'image/png' },
      { url: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
    ],
    apple: [{ url: '/icons/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
  },
  appleWebApp: {
    capable: true,
    title: 'MSBTE Marks',
    statusBarStyle: 'default',
  },
  formatDetection: { telephone: false },
  alternates: {
    canonical: '/',
  },
  openGraph: {
    title: 'MSBTE Marks Calculator',
    description:
      'Semester marks calculator for MSBTE K-Scheme and F-Scheme diplomas, built from verified official scheme tables. Works offline and keeps marks on your device.',
    type: 'website',
    siteName: SITE_NAME,
    url: SITE_URL,
    locale: 'en_IN',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'MSBTE Marks Calculator',
    description:
      'Free MSBTE semester percentage calculator for K-Scheme and F-Scheme diploma students, built on verified official curriculum tables.',
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-image-preview': 'large',
      'max-snippet': -1,
      'max-video-preview': -1,
    },
  },
  ...({
    other: {
      ...(ADSENSE_CLIENT ? { 'google-adsense-account': ADSENSE_CLIENT } : {}),
      'google-site-verification': 'XRtX_EZP_8ak4ji8YqYy6zZwKZyl5rIrMt6rhQBbyU0',
    },
  }),
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#4f46e5' },
    { media: '(prefers-color-scheme: dark)', color: '#0f172a' },
  ],
};

const THEME_BOOTSTRAP = `(function(){try{var t=localStorage.getItem('msbte-mc:v1:theme')||'light';var d=t==='dark'||(t==='system'&&window.matchMedia&&window.matchMedia('(prefers-color-scheme: dark)').matches);if(d)document.documentElement.classList.add('dark');}catch(e){}})();`;

const SITE_JSON_LD = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'WebSite',
      '@id': `${SITE_URL}/#website`,
      url: SITE_URL,
      name: SITE_NAME,
      description: SITE_DESCRIPTION,
      inLanguage: ['en', 'mr'],
      publisher: { '@id': `${SITE_URL}/#organization` },
    },
    {
      '@type': 'Organization',
      '@id': `${SITE_URL}/#organization`,
      name: SITE_NAME,
      url: SITE_URL,
      description:
        'Independent educational resource providing a free MSBTE diploma marks and percentage calculator built on verified official scheme data.',
    },
  ],
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOTSTRAP }} />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(SITE_JSON_LD) }}
        />
      </head>
      <body className="flex min-h-screen flex-col">
        <Providers>
          <SkipLink />
          <SiteHeader />
          <main id="main-content" className="flex-1">
            {children}
          </main>
          <SiteFooter />
          <PwaRegister />
        </Providers>
        <AdSenseScript />
        <Analytics />
      </body>
    </html>
  );
}
