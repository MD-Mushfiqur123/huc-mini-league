'use client';

import { useEffect } from 'react';

export default function RegisterTrackerSW() {
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
    navigator.serviceWorker.register('/tracker-sw.js').catch(() => {});
  }, []);
  return null;
}
