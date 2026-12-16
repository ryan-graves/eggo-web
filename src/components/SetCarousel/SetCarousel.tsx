'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { SetCard } from '@/components/SetCard';
import { SetPlate } from '@/components/SetPlate';
import type { LegoSet, SectionDisplay } from '@/types';
import styles from './SetCarousel.module.css';

interface SetCarouselProps {
  title: string;
  sets: LegoSet[];
  /** Short editorial description, shown as a subtitle in the featured display. */
  description?: string;
  /** Where the whole section is listed. Shown as "View All" and, on phones, the carousel's last tile. */
  viewAllHref?: string;
  /**
   * The same destination as an in-page action, for a page with no URL to link
   * to (the public share page). Ignored when viewAllHref is set.
   */
  onViewAll?: () => void;
  /** The sets are picks rather than a list, so nothing is said about any not shown. */
  isSample?: boolean;
  emptyMessage?: string;
  /** Extract a detail string from a set for display on each card. */
  getDetail?: (set: LegoSet) => string | undefined;
  /** Display style: standard carousel, featured (enlarged), or gallery (denser). */
  display?: SectionDisplay;
  linkPrefix?: string;
  hideStatus?: boolean;
}

const DISPLAY_CLASS: Record<SectionDisplay, string> = {
  standard: '',
  featured: styles.featured,
  gallery: styles.gallery,
};

/** On desktop the track becomes a grid; cap it to this many complete rows. */
const GRID_ROWS = 2;

/** On phones the track is a horizontal carousel; it mounts at most this many cards. */
export const CAROUSEL_MAX_CARDS = 12;

/**
 * Conservative cap applied on the first render, before the layout effect can
 * measure the grid. Keeps a large section from mounting every card up front.
 */
const INITIAL_VISIBLE_COUNT = 16;

const useIsomorphicLayoutEffect =
  typeof window !== 'undefined' ? useLayoutEffect : useEffect;

export function SetCarousel({
  title,
  sets,
  description,
  viewAllHref,
  onViewAll,
  isSample = false,
  emptyMessage = 'No sets to display',
  getDetail,
  display = 'standard',
  linkPrefix,
  hideStatus,
}: SetCarouselProps): React.JSX.Element {
  const isFeatured = display === 'featured';
  const trackRef = useRef<HTMLDivElement>(null);
  // A number caps the desktop grid to whole rows so the last row is never
  // ragged; null = the track is the mobile scroll carousel, capped at
  // CAROUSEL_MAX_CARDS. Starts capped so the first render never mounts a whole
  // large section before measuring.
  const [gridCapacity, setGridCapacity] = useState<number | null>(
    INITIAL_VISIBLE_COUNT
  );

  useIsomorphicLayoutEffect(() => {
    const track = trackRef.current;
    if (!track) return;

    const measure = (): void => {
      const columns = getComputedStyle(track).gridTemplateColumns;
      // 'none' means the track is the mobile flex carousel.
      if (columns === 'none') {
        setGridCapacity(null);
        return;
      }
      const columnCount = columns.trim().split(/\s+/).length;
      setGridCapacity(columnCount * GRID_ROWS);
    };

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(track);
    return () => observer.disconnect();
  }, [display]);

  const isCarousel = gridCapacity === null;
  const displaySets = sets.slice(0, isCarousel ? CAROUSEL_MAX_CARDS : gridCapacity);
  const hiddenCount = sets.length - displaySets.length;
  const hasViewAll = !!viewAllHref || !!onViewAll;
  // A cut section always says so: with the way to the rest when there is one,
  // with a count when there isn't. Picks have no "rest" to count.
  const showMoreCount = hiddenCount > 0 && !hasViewAll && !isSample;
  const showMoreTile = isCarousel && hiddenCount > 0 && !isSample;

  const chevron = (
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
      <polyline points="9 18 15 12 9 6" />
    </svg>
  );

  const renderViewAll = (
    className: string,
    label: string,
    accessibleName?: string
  ): React.JSX.Element =>
    viewAllHref ? (
      <Link href={viewAllHref} className={className} aria-label={accessibleName}>
        {label}
        {chevron}
      </Link>
    ) : (
      <button type="button" className={className} aria-label={accessibleName} onClick={onViewAll}>
        {label}
        {chevron}
      </button>
    );

  return (
    <section className={`${styles.section} ${DISPLAY_CLASS[display]}`.trim()}>
      <div className={styles.header}>
        <div className={styles.headerText}>
          <h2 className={styles.title}>{title}</h2>
          {isFeatured && description && (
            <p className={styles.subtitle}>{description}</p>
          )}
        </div>
        {hasViewAll && sets.length > 0 && renderViewAll(styles.viewAll, 'View All')}
        {showMoreCount && (
          <span className={styles.moreCount}>+{hiddenCount.toLocaleString()} more</span>
        )}
      </div>

      {displaySets.length === 0 ? (
        <div className={styles.empty}>
          <p>{emptyMessage}</p>
        </div>
      ) : (
        <div className={styles.carousel}>
          <div className={styles.track} ref={trackRef}>
            {displaySets.map((set) => (
              <div key={set.id} className={styles.item}>
                {isFeatured ? (
                  <SetPlate set={set} linkPrefix={linkPrefix} hideStatus={hideStatus} />
                ) : (
                  <SetCard
                    set={set}
                    compact
                    detail={getDetail?.(set)}
                    linkPrefix={linkPrefix}
                    hideStatus={hideStatus}
                  />
                )}
              </div>
            ))}
            {showMoreTile && (
              <div className={`${styles.item} ${styles.moreItem}`}>
                {hasViewAll ? (
                  renderViewAll(
                    styles.moreTile,
                    `See all ${sets.length.toLocaleString()}`,
                    `See all ${sets.length.toLocaleString()} sets in ${title}`
                  )
                ) : (
                  <div className={`${styles.moreTile} ${styles.moreTileStatic}`}>
                    +{hiddenCount.toLocaleString()} more
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
