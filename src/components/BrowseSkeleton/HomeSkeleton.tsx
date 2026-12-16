import { DEFAULT_HOME_SECTIONS } from '@/components/CollectionHome/sectionRegistry';
import { SetCardSkeleton } from '@/components/SetCardSkeleton';
import type { HomeSectionConfig, SectionDisplay } from '@/types';
import styles from './BrowseSkeleton.module.css';

interface HomeSkeletonProps {
  sections: HomeSectionConfig[] | undefined;
  showCustomize: boolean;
  hideStatus: boolean;
}

/** Sections drawn; together they fill the first screens. */
const MAX_SECTIONS = 3;

/** Cards for two rows of the desktop grid at its widest, per display. */
const CARD_COUNT: Record<Exclude<SectionDisplay, 'featured'>, number> = {
  standard: 14,
  gallery: 18,
};

/**
 * Mirrors CollectionHome: one placeholder section per configured home
 * section, in its display style. Which sections turn out to have sets isn't
 * known until they load, so this assumes they all do.
 */
export function HomeSkeleton({
  sections = DEFAULT_HOME_SECTIONS,
  showCustomize,
  hideStatus,
}: HomeSkeletonProps): React.JSX.Element {
  const displays = sections.slice(0, MAX_SECTIONS).map((section) => section.display ?? 'standard');

  return (
    <div className={styles.home} role="status" aria-label="Loading…">
      {showCustomize && (
        <div className={styles.customizeRow}>
          <div className={`skeleton-shimmer ${styles.customizeButton}`} />
        </div>
      )}

      {displays.map((display, section) =>
        display === 'featured' ? (
          <div key={section} className={`${styles.section} ${styles.featured}`}>
            <div className={styles.sectionHeader}>
              <div className={`skeleton-shimmer ${styles.line} ${styles.title}`} />
              <div className={`skeleton-shimmer ${styles.line} ${styles.subtitle}`} />
            </div>
            <div className={styles.track}>
              {Array.from({ length: 2 }).map((_, i) => (
                <div key={i} className={styles.item}>
                  <div className={styles.plate}>
                    <div className={`skeleton-shimmer ${styles.plateImage}`} />
                    <div className={styles.plateInfo}>
                      <div className={`skeleton-shimmer ${styles.line} ${styles.plateName}`} />
                      <div
                        className={`skeleton-shimmer ${styles.line} ${styles.plateName} ${styles.plateNameSecond}`}
                      />
                      <div className={`skeleton-shimmer ${styles.line} ${styles.plateNumber}`} />
                      <div className={`skeleton-shimmer ${styles.line} ${styles.plateSpec}`} />
                      {!hideStatus && <div className={`skeleton-shimmer ${styles.plateStatus}`} />}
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
              <div className={`skeleton-shimmer ${styles.line} ${styles.title}`} />
            </div>
            <div className={styles.track}>
              {Array.from({ length: CARD_COUNT[display] }).map((_, i) => (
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
