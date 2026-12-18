import type { SectionDisplay } from '@/types';

/** One section of the Home view as its loading skeleton draws it. */
export interface HomeSkeletonSection {
  /** Absent means 'standard', as in a saved home layout. */
  display?: SectionDisplay;
  /** How many sets the section holds, when known. */
  count?: number;
}

/**
 * localStorage key for the shape of the Home view as it was last shown: each
 * section's display style and how many sets it held, nothing about the sets
 * themselves. The first skeleton of a visit is drawn before the collection is
 * known, and without this it could only guess at the default layout.
 */
const HOME_SKELETON_KEY = 'eggo_home_skeleton';

const DISPLAYS: readonly SectionDisplay[] = ['standard', 'featured', 'gallery'];

/**
 * Sections worth remembering. The skeleton draws the first screens of them,
 * or all of them when the page reopens scrolled down.
 */
const MAX_REMEMBERED_SECTIONS = 6;

export function storeHomeSkeleton(sections: HomeSkeletonSection[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      HOME_SKELETON_KEY,
      JSON.stringify(sections.slice(0, MAX_REMEMBERED_SECTIONS))
    );
  } catch {
    // Storage unavailable (private mode, blocked site data): the next
    // skeleton falls back to the default layout.
  }
}

/** The stored value as written, for `useSyncExternalStore` (a stable snapshot). */
export function readStoredHomeSkeleton(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(HOME_SKELETON_KEY);
  } catch {
    return null;
  }
}

/** Reads a stored value back, dropping anything that isn't a section. */
export function parseHomeSkeleton(stored: string | null): HomeSkeletonSection[] | undefined {
  if (!stored) return undefined;
  try {
    const parsed: unknown = JSON.parse(stored);
    if (!Array.isArray(parsed)) return undefined;

    const sections: HomeSkeletonSection[] = [];
    for (const entry of parsed) {
      if (typeof entry !== 'object' || entry === null) continue;
      const { display, count } = entry as Record<string, unknown>;
      sections.push({
        display: DISPLAYS.find((known) => known === display),
        count: typeof count === 'number' && count > 0 ? Math.floor(count) : undefined,
      });
    }
    return sections.length > 0 ? sections : undefined;
  } catch {
    return undefined;
  }
}
