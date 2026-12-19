import { useSyncExternalStore } from 'react';

function subscribeToAppliedTheme(onChange: () => void): () => void {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  return () => observer.disconnect();
}

function readAppliedTheme(): string {
  return document.documentElement.dataset.theme ?? '';
}

function readServerTheme(): string {
  return '';
}

/**
 * The theme forced on the page right now: `data-theme` on <html> (`light` or
 * `dark`), or an empty string while it follows the system. For anything that
 * holds on to colors it read from the page and has to start over when the
 * theme changes under it.
 */
export function useAppliedTheme(): string {
  return useSyncExternalStore(subscribeToAppliedTheme, readAppliedTheme, readServerTheme);
}
