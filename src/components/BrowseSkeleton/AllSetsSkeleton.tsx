import { SetCardSkeleton } from '@/components/SetCardSkeleton';
import styles from './BrowseSkeleton.module.css';

interface AllSetsSkeletonProps {
  hideStatus: boolean;
}

/** Two rows of the grid on a wide screen; phones show the first six. */
const CARD_COUNT = 12;

/** Mirrors SetList: the glass filter bar, the stats line, and the card grid. */
export function AllSetsSkeleton({ hideStatus }: AllSetsSkeletonProps): React.JSX.Element {
  return (
    <div className={`${styles.allSets} skeleton-sheen`} role="status" aria-label="Loading…">
      <div className={`${styles.filterBar} glass-host`}>
        <div className={`${styles.control} ${styles.search}`} />
        {!hideStatus && <div className={`${styles.control} ${styles.picker}`} />}
        <div className={`${styles.control} ${styles.picker}`} />
        <div className={`${styles.control} ${styles.picker}`} />
        <div className={`${styles.control} ${styles.picker} ${styles.sortPicker}`} />
        <div className={`${styles.control} ${styles.picker} ${styles.sortButton}`} />
        <div className={`${styles.control} ${styles.filterButton}`} />
      </div>

      <div className={styles.stats}>
        <div className={`skeleton-block ${styles.line} ${styles.statShort}`} />
        <div className={`skeleton-block ${styles.line} ${styles.statLong}`} />
      </div>

      <div className={styles.grid}>
        {Array.from({ length: CARD_COUNT }).map((_, i) => (
          <SetCardSkeleton key={i} hideStatus={hideStatus} />
        ))}
      </div>
    </div>
  );
}
