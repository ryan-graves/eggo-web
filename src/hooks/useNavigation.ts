'use client';

import { useRouter } from 'next/navigation';
import { useCallback } from 'react';
import { navigateBehindSweep, navigateWithTransition } from '@/lib/viewTransitions';

/** SessionStorage key for tracking the last browse path */
export const LAST_BROWSE_PATH_KEY = 'eggo_last_browse_path';

/** SessionStorage key prefix for saving scroll positions per path */
export const SCROLL_POSITION_PREFIX = 'eggo_scroll_';

/** SessionStorage key for the last filter/sort query used on /all */
export const ALL_SETS_QUERY_KEY = 'eggo_all_sets_query';

/**
 * Hook providing navigation helpers with scroll position tracking.
 * Saves scroll position on forward navigation so browse views can
 * restore it when the user returns. Every navigation made here runs inside a
 * route transition (lib/viewTransitions).
 */
export function useNavigation() {
  const router = useRouter();

  const navigateTo = useCallback(
    (href: string) => {
      sessionStorage.setItem(
        `${SCROLL_POSITION_PREFIX}${window.location.pathname}`,
        String(window.scrollY)
      );
      navigateWithTransition('forward', () => router.push(href), href);
    },
    [router]
  );

  /**
   * Navigate back to the last browse view, or fall back to a given href.
   * Used by header back buttons and post-delete redirects.
   */
  const navigateBack = useCallback(
    (fallbackHref?: string) => {
      const lastBrowsePath =
        typeof sessionStorage !== 'undefined' ? sessionStorage.getItem(LAST_BROWSE_PATH_KEY) : null;

      const target = lastBrowsePath ?? fallbackHref;
      if (target) {
        navigateWithTransition('back', () => router.push(target), target);
      } else {
        navigateWithTransition('back', () => router.back());
      }
    },
    [router]
  );

  /** Step back one history entry, e.g. closing a form opened over a page. */
  const historyBack = useCallback(() => {
    navigateWithTransition('back', () => router.back());
  }, [router]);

  /**
   * Step back one history entry behind a sweep that opens from `origin`, the
   * control that finished the form's job (Add Set). Where no sweep can play
   * it is `historyBack`.
   */
  const historyBackBehindSweep = useCallback(
    (origin: Element | null) => {
      navigateBehindSweep(origin, 'back', () => router.back());
    },
    [router]
  );

  return { navigateTo, navigateBack, historyBack, historyBackBehindSweep, router };
}

/**
 * Hook for back navigation only (used by Header component).
 */
export function useBackNavigation() {
  const { navigateBack } = useNavigation();
  return { goBack: navigateBack };
}
