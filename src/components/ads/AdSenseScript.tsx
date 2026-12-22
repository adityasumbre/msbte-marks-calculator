'use client';

import Script from 'next/script';
import { ADSENSE_CLIENT, ADS_ENABLED } from '@/lib/site';

/**
 * Loads the Google AdSense library once, only when a publisher id is configured.
 * Keeping this gated means the site stays ad-free (and fast) until approval.
 */
export function AdSenseScript() {
  if (!ADS_ENABLED) return null;
  return (
    <Script
      id="adsense-library"
      async
      strategy="afterInteractive"
      crossOrigin="anonymous"
      src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADSENSE_CLIENT}`}
    />
  );
}
