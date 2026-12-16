import styles from './BrowseSkeleton.module.css';

interface ToolbarSkeletonProps {
  /** Reserve the Add Set button (signed-in layout only). */
  showAddButton?: boolean;
}

/** Placeholders for the browse toolbar's controls; render inside the page's toolbar row. */
export function ToolbarSkeleton({ showAddButton = false }: ToolbarSkeletonProps): React.JSX.Element {
  return (
    <>
      <div className={`skeleton-shimmer ${styles.toggle}`} />
      {showAddButton && <div className={`skeleton-shimmer ${styles.addButton}`} />}
    </>
  );
}
