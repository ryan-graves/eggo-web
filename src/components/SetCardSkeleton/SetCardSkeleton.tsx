'use client';

import styles from './SetCardSkeleton.module.css';

interface SetCardSkeletonProps {
  /** Mirror the compact card used in home carousels. */
  compact?: boolean;
  /** Leave out the status badge, as SetCard does on public pages that hide it. */
  hideStatus?: boolean;
  /** One line of name, for a row whose names all fit on one. */
  shortName?: boolean;
}

/**
 * Placeholder for a SetCard. Every block reserves the line box of the text it
 * stands in for (names are clamped to two lines), so a loaded card of the same
 * width is the same height. A loaded row is one line shorter when none of its
 * names wrap, which `shortName` mirrors where the rows are known.
 */
export function SetCardSkeleton({
  compact = false,
  hideStatus = false,
  shortName = false,
}: SetCardSkeletonProps): React.JSX.Element {
  const block = (className: string): React.JSX.Element => (
    <div className={`skeleton-block ${className}`} />
  );

  return (
    <div className={styles.card}>
      <div className={styles.imageContainer}>{block(styles.image)}</div>

      <div className={styles.content}>
        <div className={styles.nameLines}>
          {block(`${styles.line} ${styles.name}`)}
          {!shortName && block(`${styles.line} ${styles.name} ${styles.nameSecond}`)}
        </div>
        {block(`${styles.line} ${styles.setNumber}`)}

        {compact ? (
          <div className={styles.compactFooter}>
            {block(`${styles.line} ${styles.detail}`)}
            {!hideStatus && block(styles.badge)}
          </div>
        ) : (
          <>
            <div className={styles.meta}>
              {!hideStatus && block(styles.badge)}
              {block(`${styles.badge} ${styles.owner}`)}
            </div>
            <div className={styles.details}>
              {block(`${styles.line} ${styles.detailShort}`)}
              {block(`${styles.line} ${styles.detailShort}`)}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
