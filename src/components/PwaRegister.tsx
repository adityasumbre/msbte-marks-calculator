'use client';

import { useEffect } from 'react';

/**
 * Registers the offline service worker in production builds only.
 * The worker file (public/sw.js → out/sw.js) is generated after `next build`
 * by scripts/build-sw.mjs with a precache manifest of the exported site.
 */
export function PwaRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production') return;
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;

    const register = () => {
      navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {
        // Offline support is an enhancement; the app still works online.
      });
    };

    if (document.readyState === 'complete') register();
    else {
      window.addEventListener('load', register, { once: true });
      return () => window.removeEventListener('load', register);
    }
  }, []);

  return null;
}
