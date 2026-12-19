'use client';

import { useLayoutEffect, useState } from 'react';
import { flushSync } from 'react-dom';
import { dissolveInPlace } from '@/lib/viewTransitions';

/**
 * Whether a page should still draw its loading state (a skeleton, a spinner).
 *
 * It follows `isLoading`, but holds on for one more render when loading ends
 * so the swap to the content can run inside a view transition: the skeleton
 * dissolves into the page it stood in for, rather than being cut to it. What
 * the two share (the header, the page itself) stays put throughout.
 *
 * Without the View Transitions API, under reduced motion, or while a route
 * transition is already playing, the swap is immediate, before paint.
 *
 * @param isLoading  True while the content isn't there to show.
 * @returns True while the loading state should be on screen. Gate the content
 *          (and anything that waits for it, such as restoring scroll) on this
 *          rather than on `isLoading`.
 */
export function useSkeletonHandoff(isLoading: boolean): boolean {
  const [isHolding, setIsHolding] = useState(isLoading);

  // Loading again (a slow view switch, a refetch that clears the page): arm
  // the next handoff. Adjusted during render, so no frame shows stale state.
  if (isLoading && !isHolding) {
    setIsHolding(true);
  }

  useLayoutEffect(() => {
    if (isLoading || !isHolding) return;

    const reveal = (): void => setIsHolding(false);
    // The transition calls back once it has pictured the skeleton; the content
    // has to be in the DOM by the time the callback returns, hence flushSync.
    if (!dissolveInPlace(() => flushSync(reveal))) reveal();
  }, [isLoading, isHolding]);

  return isLoading || isHolding;
}
