'use client';

import { useEffect, useRef } from 'react';
import { ADSENSE_CLIENT, ADS_ENABLED } from '@/lib/site';

interface AdSlotProps {
  /** Ad unit id from the AdSense dashboard (data-ad-slot). */
  slot: string;
  /** Accessible label describing where the ad sits. */
  label?: string;
  className?: string;
  format?: 'auto' | 'fluid' | 'rectangle' | 'horizontal' | 'vertical';
}

declare global {
  interface Window {
    adsbygoogle?: unknown[];
  }
}

/**
 * Policy-compliant display ad slot.
 *
 * - Renders nothing until NEXT_PUBLIC_ADSENSE_CLIENT is configured.
 * - Clearly labelled "Advertisement" so it can never be mistaken for navigation.
 * - Never overlays, redirects or forces clicks; it sits in normal document flow.
 */
export function AdSlot({ slot, label = 'Advertisement', className = '', format = 'auto' }: AdSlotProps) {
  const pushed = useRef(false);

  useEffect(() => {
    if (!ADS_ENABLED || !slot || pushed.current) return;
    pushed.current = true;
    try {
      (window.adsbygoogle = window.adsbygoogle || []).push({});
    } catch {
      // Ad blockers or delayed script loads should never break the page.
    }
  }, [slot]);

  if (!ADS_ENABLED || !slot) return null;

  return (
    <aside aria-label={label} className={`my-6 ${className}`}>
      <p className="mb-1.5 text-center text-[10px] font-bold uppercase tracking-[0.18em] text-slate-400 dark:text-slate-500">
        {label}
      </p>
      <ins
        className="adsbygoogle block"
        style={{ display: 'block' }}
        data-ad-client={ADSENSE_CLIENT}
        data-ad-slot={slot}
        data-ad-format={format}
        data-full-width-responsive="true"
      />
    </aside>
  );
}
