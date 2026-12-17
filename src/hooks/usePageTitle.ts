'use client';

import { useEffect } from 'react';

const SITE_NAME = 'Eggo';

/**
 * Names the browser tab after the current page ("Bonsai Tree · Eggo"). For the
 * signed-in pages, which are client components and so can't export Next.js
 * metadata. The previous title comes back when the page unmounts: the root
 * layout's title is the same on every one of these routes, so Next.js has no
 * reason to write it again on navigation. Pass nothing while the name is
 * still loading.
 */
export function usePageTitle(title: string | null | undefined): void {
  useEffect(() => {
    if (!title) return;
    const previous = document.title;
    document.title = `${title} · ${SITE_NAME}`;
    return () => {
      document.title = previous;
    };
  }, [title]);
}
