/**
 * Central site configuration.
 *
 * Every deployment-specific value lives here so the site stays portable across
 * free static hosts. All values are optional; features that need a missing
 * value stay disabled instead of breaking the build.
 */

const env = {
  siteUrl: process.env.NEXT_PUBLIC_SITE_URL,
  contactEmail: process.env.NEXT_PUBLIC_CONTACT_EMAIL,
  contactEndpoint: process.env.NEXT_PUBLIC_CONTACT_ENDPOINT,
  adsenseClient: process.env.NEXT_PUBLIC_ADSENSE_CLIENT,
  adsenseSlot: process.env.NEXT_PUBLIC_ADSENSE_SLOT,
  analyticsProvider: process.env.NEXT_PUBLIC_ANALYTICS_PROVIDER,
  analyticsDomain: process.env.NEXT_PUBLIC_ANALYTICS_DOMAIN,
};

/** Production origin used for canonical URLs, sitemap and structured data. */
export function getSiteUrl(): string {
  if (env.siteUrl?.trim()) return env.siteUrl.trim().replace(/\/+$/, '');
  if (process.env.VERCEL_URL) return `https://${process.env.VERCEL_URL.replace(/^https?:\/\//, '').replace(/\/+$/, '')}`;
  if (process.env.URL) {
    const value = process.env.URL.trim();
    return (/^https?:\/\//.test(value) ? value : `https://${value}`).replace(/\/+$/, '');
  }
  return 'http://localhost:3000';
}

/**
 * Public contact address shown on the Contact page and in legal pages.
 * Replace `your-email@gmail.com` with the real inbox before launch, or set
 * NEXT_PUBLIC_CONTACT_EMAIL in your hosting environment.
 */
export const CONTACT_EMAIL = env.contactEmail?.trim() || '';

/** True when a real contact email is configured. */
export const CONTACT_EMAIL_CONFIGURED = CONTACT_EMAIL.length > 0;

/**
 * Optional form-post endpoint (Formspree, Web3Forms, Basin, ...). When empty,
 * the contact form falls back to opening the visitor's mail client with the
 * message pre-filled — no data leaves the browser otherwise.
 */
export const CONTACT_ENDPOINT = env.contactEndpoint?.trim() || '';

/** Google AdSense publisher id, e.g. `ca-pub-1234567890123456`. Ads render only when set. */
export const ADSENSE_CLIENT = env.adsenseClient?.trim() || '';

/** Whether ads can be displayed at all. */
export const ADS_ENABLED = ADSENSE_CLIENT.length > 0;

/**
 * Default responsive ad unit id (data-ad-slot) used by in-page placements.
 * Leave empty until you have an approved ad unit — slots without an id stay
 * hidden even when the publisher id is configured.
 */
export const ADSENSE_SLOT = env.adsenseSlot?.trim() || '';

/** Analytics provider: 'plausible' | 'umami' | 'vercel' | '' (disabled). */
export const ANALYTICS_PROVIDER = (env.analyticsProvider?.trim().toLowerCase() || '') as
  | ''
  | 'plausible'
  | 'umami'
  | 'vercel';

/** Domain reported to the analytics provider (defaults to the production host). */
export const ANALYTICS_DOMAIN = env.analyticsDomain?.trim() || '';

export const SITE_NAME = 'MSBTE Marks Calculator';

export const SITE_DESCRIPTION =
  'Free MSBTE semester marks calculator built on verified official K-Scheme and F-Scheme curriculum tables. Calculate percentage, subject pass/fail and what you need for your target.';
