import { DEFAULT_HOME_SECTIONS } from '@/components/CollectionHome/sectionRegistry';
import { SetCardSkeleton } from '@/components/SetCardSkeleton';
import type { HomeSkeletonSection } from '@/lib/homeSkeletonMemory';
import type { SectionDisplay } from '@/types';
import styles from './BrowseSkeleton.module.css';

interface HomeSkeletonProps {
  sections: HomeSkeletonSection[] | undefined;
  showCustomize: boolean;
  hideStatus: boolean;
}

/** Sections drawn; together they fill the first screens. */
const MAX_SECTIONS = 3;

/**
 * Cards for two rows of the desktop grid at its widest, per display. The grid
 * clips rows past the second, and phones show the first four.
 */
const CARD_COUNT: Record<SectionDisplay, number> = {
  standard: 14,
  featured: 6,
  gallery: 18,
};

/** A section's placeholder cards: as many as it holds when that is known. */
function cardCount(display: SectionDisplay, count: number | undefined): number {
  return Math.min(count ?? CARD_COUNT[display], CARD_COUNT[display]);
}

/**
 * Mirrors CollectionHome: one placeholder section per home section, in its
 * display style. Given a saved layout alone it assumes every section has
 * sets; the layout remembered from the last visit (lib/homeSkeletonMemory)
 * lists only the sections that did, with their counts.
 */
export function HomeSkeleton({
  sections = DEFAULT_HOME_SECTIONS,
  showCustomize,
  hideStatus,
}: HomeSkeletonProps): React.JSX.Element {
  const drawn = sections.slice(0, MAX_SECTIONS).map((section) => {
    const display = section.display ?? 'standard';
    return { display, cards: cardCount(display, section.count) };
  });

  return (
    <div className={`${styles.home} skeleton-sheen`} role="status" aria-label="Loading…">
      {showCustomize && (
        <div className={styles.customizeRow}>
          <div className={`skeleton-block ${styles.customizeButton}`} />
        </div>
      )}

      {drawn.map(({ display, cards }, section) =>
        display === 'featured' ? (
          <div key={section} className={`${styles.section} ${styles.featured}`}>
            <div className={styles.sectionHeader}>
              <div className={`skeleton-block ${styles.line} ${styles.title}`} />
              <div className={`skeleton-block ${styles.line} ${styles.subtitle}`} />
            </div>
            <div className={styles.track}>
              {Array.from({ length: cards }).map((_, i) => (
                <div key={i} className={styles.item}>
                  <div className={styles.plate}>
                    <div className={`skeleton-block ${styles.plateImage}`} />
                    <div className={styles.plateInfo}>
                      <div className={`skeleton-block ${styles.line} ${styles.plateName}`} />
                      <div
                        className={`skeleton-block ${styles.line} ${styles.plateName} ${styles.plateNameSecond}`}
                      />
                      <div className={`skeleton-block ${styles.line} ${styles.plateNumber}`} />
                      <div className={`skeleton-block ${styles.line} ${styles.plateSpec}`} />
                      {!hideStatus && <div className={`skeleton-block ${styles.plateStatus}`} />}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div
            key={section}
            className={`${styles.section} ${display === 'gallery' ? styles.gallery : ''}`.trim()}
          >
            <div className={styles.sectionHeader}>
              <div className={`skeleton-block ${styles.line} ${styles.title}`} />
            </div>
            <div className={styles.track}>
              {Array.from({ length: cards }).map((_, i) => (
                <div key={i} className={styles.item}>
                  <SetCardSkeleton compact hideStatus={hideStatus} />
                </div>
              ))}
            </div>
          </div>
        )
      )}
    </div>
  );
}
