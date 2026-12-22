'use client';

import Script from 'next/script';
import { ANALYTICS_DOMAIN, ANALYTICS_PROVIDER } from '@/lib/site';

/**
 * Optional, privacy-friendly analytics (Plausible or Umami — cookieless by
 * default). Completely disabled unless NEXT_PUBLIC_ANALYTICS_PROVIDER is set,
 * so the default deployment collects nothing.
 */
export function Analytics() {
  const domain = ANALYTICS_DOMAIN;

  if (ANALYTICS_PROVIDER === 'plausible') {
    return (
      <Script
        defer
        data-domain={domain}
        strategy="afterInteractive"
        src="https://plausible.io/js/script.js"
      />
    );
  }

  if (ANALYTICS_PROVIDER === 'umami') {
    return (
      <Script
        defer
        data-website-id={domain}
        strategy="afterInteractive"
        src="https://cloud.umami.is/script.js"
      />
    );
  }

  return null;
}
