'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { SetCarousel } from '@/components/SetCarousel';
import { HomeSectionsSheet } from '@/components/HomeSectionsSheet';
import { FILTER_PARAMS } from '@/components/SetList/setListFilters';
import { storeHomeSkeleton } from '@/lib/homeSkeletonMemory';
import type { LegoSet, HomeSectionConfig } from '@/types';
import { resolveSection, DEFAULT_HOME_SECTIONS, getSessionShuffleSeed } from './sectionRegistry';
import styles from './CollectionHome.module.css';
import { ButtonGlass } from '@/components/ButtonGlass';

interface CollectionHomeProps {
  sets: LegoSet[];
  /**
   * The collection's saved home layout. Falls back to DEFAULT_HOME_SECTIONS
   * when undefined. Shared by all members and inherited by the public link.
   */
  sections?: HomeSectionConfig[];
  /** When true, hides the customize UI (public share view) */
  readOnly?: boolean;
  /** Persists a new layout. Required to enable the customize UI. */
  onSaveSections?: (sections: HomeSectionConfig[]) => void;
  /** Link prefix for set detail URLs (e.g., '/share/abc123/set') */
  linkPrefix?: string;
  /** Hide status badges on cards */
  hideStatus?: boolean;
  /**
   * Opens All Sets with a section's query (the /all query format). For a page
   * with no /all route to link to (the public share page): its sections get
   * "View All" as a button that calls this instead of a link.
   */
  onViewAll?: (query: string) => void;
}

export function CollectionHome({
  sets,
  sections,
  readOnly = false,
  onSaveSections,
  linkPrefix,
  hideStatus,
  onViewAll,
}: CollectionHomeProps): React.JSX.Element {
  const [showCustomize, setShowCustomize] = useState(false);
  // The session seed keeps random sections (Discover) showing the same picks
  // across realtime refetches and across opening a set and coming back (this
  // component remounts on return); a reload draws new ones.
  const [shuffleSeed] = useState(getSessionShuffleSeed);

  const canCustomize = !readOnly && !!onSaveSections;
  // Public pages are read-only and pass a share linkPrefix; neither may offer to add.
  const canAddSets = !readOnly && !linkPrefix;
  const sectionConfigs = sections ?? DEFAULT_HOME_SECTIONS;

  const availableThemes = useMemo(() => {
    const themeSet = new Set<string>();
    sets.forEach((s) => {
      if (s.theme) themeSet.add(s.theme);
    });
    return Array.from(themeSet).sort();
  }, [sets]);

  const resolvedSections = useMemo(() => {
    return sectionConfigs
      .map((config) => {
        const resolved = resolveSection(config);
        if (!resolved) return null;
        const query = resolved.viewAllFilter;
        // Where status is hidden All Sets ignores a status filter, so a status
        // section can't be listed in full there.
        const canViewAll =
          query !== undefined &&
          !(hideStatus && new URLSearchParams(query).has(FILTER_PARAMS.status));
        return {
          ...resolved,
          sets: resolved.getSets(sets, shuffleSeed),
          display: config.display ?? 'standard',
          // Public share view has no /all route, so only link there in the app.
          viewAllHref: canViewAll && !readOnly && !onViewAll ? `/all?${query}` : undefined,
          onViewAll: canViewAll && onViewAll ? (): void => onViewAll(query) : undefined,
        };
      })
      .filter(
        (section): section is NonNullable<typeof section> =>
          section !== null && section.sets.length > 0
      );
  }, [sectionConfigs, sets, readOnly, shuffleSeed, hideStatus, onViewAll]);

  // The member's own Home, as drawn: the next visit's skeleton mirrors it
  // before the collection has loaded. (A share page knows its layout sooner.)
  useEffect(() => {
    if (readOnly || sets.length === 0) return;
    storeHomeSkeleton(
      resolvedSections.map((section) => ({ display: section.display, count: section.sets.length }))
    );
  }, [readOnly, sets.length, resolvedSections]);

  const handleSaveSections = (newSections: HomeSectionConfig[]): void => {
    onSaveSections?.(newSections);
    setShowCustomize(false);
  };

  if (sets.length === 0) {
    return (
      <div className={styles.empty}>
        <p>{readOnly ? 'This collection is empty.' : 'Your collection is empty.'}</p>
        {!readOnly && <p>Add your first set to begin.</p>}
        {canAddSets && (
          <Link href="/add-set" className={`btn-default btn-primary ${styles.emptyAction}`}>
            <ButtonGlass />
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M12 5v14M5 12h14" />
            </svg>
            Add Set
          </Link>
        )}
      </div>
    );
  }

  return (
    <div className={styles.container}>
      {canCustomize && (
        <div className={styles.customizeRow}>
          <button
            type="button"
            className={`btn-small btn-secondary ${styles.customizeButton}`}
            onClick={() => setShowCustomize(true)}
          >
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z" />
              <circle cx="12" cy="12" r="3" />
            </svg>
            Customize
          </button>
        </div>
      )}

      {resolvedSections.length === 0 ? (
        <div className={styles.emptySections}>
          <p>None of your home sections have matching sets.</p>
          {canCustomize && (
            <button
              type="button"
              className="btn-default btn-secondary"
              onClick={() => setShowCustomize(true)}
            >
              Customize your home sections
            </button>
          )}
        </div>
      ) : (
        resolvedSections.map((section) => (
          <SetCarousel
            key={section.id}
            title={section.title}
            description={section.description}
            sets={section.sets}
            emptyMessage={section.emptyMessage}
            getDetail={section.getDetail}
            display={section.display}
            viewAllHref={section.viewAllHref}
            onViewAll={section.onViewAll}
            isSample={section.isSample}
            linkPrefix={linkPrefix}
            hideStatus={hideStatus}
          />
        ))
      )}

      {canCustomize && (
        <HomeSectionsSheet
          isOpen={showCustomize}
          onClose={() => setShowCustomize(false)}
          sections={sectionConfigs}
          onSave={handleSaveSections}
          availableThemes={availableThemes}
        />
      )}
    </div>
  );
}
