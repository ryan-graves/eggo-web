'use client';

import { useLayoutEffect, useRef, type RefObject } from 'react';

/**
 * Lets a browse skeleton stand in for a page that was left scrolled down (a
 * reload, a restored tab): once, before it is painted, the page is scrolled to
 * `scrollTop`, so the content that replaces the skeleton arrives where the
 * skeleton already is.
 *
 * The region is given the height that scroll needs, so the position is never
 * clamped (and then saved, clamped, by useScrollMemory). Its band of light
 * starts at the top of the screen rather than the top of the region: the band
 * is slanted, so far down a tall region it would trail off to the left of the
 * screen and never cross it.
 */
export function useSkeletonScroll(
  regionRef: RefObject<HTMLElement | null>,
  scrollTop: number,
  ready: boolean = true
): void {
  const hasScrolledRef = useRef(false);

  useLayoutEffect(() => {
    const region = regionRef.current;
    if (!region || !ready || scrollTop <= 0 || hasScrolledRef.current) return;
    hasScrolledRef.current = true;

    const regionTop = region.getBoundingClientRect().top + window.scrollY;
    region.style.minHeight = `${Math.max(0, scrollTop + window.innerHeight - regionTop)}px`;
    window.scrollTo({ top: scrollTop, behavior: 'instant' });
    region.style.setProperty(
      '--skeleton-sheen-top',
      `${Math.max(0, window.scrollY - regionTop)}px`
    );
  }, [regionRef, scrollTop, ready]);
}
