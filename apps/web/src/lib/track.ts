'use client';

export type TrackType = 'view' | 'click' | 'cart';

const OPT_OUT = 'mk_no_stats';

/** Devices of the shop team are excluded by opening the shop once with ?stats=off (and back with ?stats=on). */
export function applyStatsSwitch(search: string) {
  const v = new URLSearchParams(search).get('stats');
  try {
    if (v === 'off') localStorage.setItem(OPT_OUT, '1');
    if (v === 'on') localStorage.removeItem(OPT_OUT);
  } catch {
    /* storage blocked: nothing to remember */
  }
}

/**
 * Count product demand (no cookie, no ID: the API only adds 1 to a daily counter).
 * Skipped for the team's own devices, "Do Not Track" and "Global Privacy Control".
 */
export function track(type: TrackType, productId: string) {
  try {
    if (localStorage.getItem(OPT_OUT) === '1') return;
    const nav = navigator as Navigator & { globalPrivacyControl?: boolean };
    if (nav.doNotTrack === '1' || nav.globalPrivacyControl) return;
    if (type === 'view') {
      // a product page counts once per tab, not on every reload
      const key = `mk_seen_${productId}`;
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, '1');
    }
  } catch {
    /* storage blocked: still count, without the once-per-tab rule */
  }
  void fetch('/api/v1/analytics/event', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ type, productId }),
    keepalive: true,
    credentials: 'omit',
  }).catch(() => undefined);
}
