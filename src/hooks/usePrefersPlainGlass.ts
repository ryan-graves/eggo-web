'use client';

import { useSyncExternalStore } from 'react';

/** Users who ask the OS for less transparency or more contrast get plain controls. */
export const PLAIN_GLASS_QUERY = '(prefers-reduced-transparency: reduce), (prefers-contrast: more)';

function subscribe(onChange: () => void): () => void {
  const query = window.matchMedia(PLAIN_GLASS_QUERY);
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
}

/**
 * Whether the WebGL glass effects (the segmented control's lens, a dragged
 * row's glass) should stay off for this user.
 */
export function usePrefersPlainGlass(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(PLAIN_GLASS_QUERY).matches,
    () => false
  );
}
