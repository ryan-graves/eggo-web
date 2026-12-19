'use client';

import { useEffect } from 'react';

const SITE_NAME = 'Eggo';

/** The title the most recently mounted page asked for; only that page defends it. */
let activeTitle: string | null = null;

/**
 * Names the browser tab after the current page ("Bonsai Tree · Eggo"). For the
 * signed-in pages, which are client components and so can't export Next.js
 * metadata. Pass nothing while the name is still loading.
 *
 * Next.js owns the `<title>` element and writes it again on navigations (and
 * when streamed metadata lands), with the root layout's title, so setting
 * `document.title` once doesn't hold: the title is re-applied whenever
 * something else changes it. What the framework last wrote is put back when
 * the page unmounts.
 */
export function usePageTitle(title: string | null | undefined): void {
  useEffect(() => {
    if (!title) return;
    const wanted = `${title} · ${SITE_NAME}`;
    let frameworkTitle = document.title;
    activeTitle = wanted;

    const apply = (): void => {
      // No <title> for a moment while the framework swaps it: assigning then
      // would add a second element. Wait for the new one.
      if (activeTitle !== wanted || !document.querySelector('title')) return;
      if (document.title === wanted) return;
      frameworkTitle = document.title;
      document.title = wanted;
    };

    apply();
    const observer = new MutationObserver(apply);
    observer.observe(document.head, { childList: true, subtree: true, characterData: true });

    return () => {
      observer.disconnect();
      if (activeTitle === wanted) activeTitle = null;
      if (document.title === wanted) document.title = frameworkTitle;
    };
  }, [title]);
}
