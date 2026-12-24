'use client';

import { useEffect } from 'react';
import { applyStatsSwitch, track } from '@/lib/track';

/** Counts one product-page view (see lib/track.ts). */
export function TrackView({ productId }: { productId: string }) {
  useEffect(() => track('view', productId), [productId]);
  return null;
}

/** Reads ?stats=off / ?stats=on once per page load (team devices opt out of the statistics). */
export function StatsSwitch() {
  useEffect(() => applyStatsSwitch(window.location.search), []);
  return null;
}
