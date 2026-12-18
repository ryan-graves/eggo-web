import styles from './BrowseSkeleton.module.css';

interface ToolbarSkeletonProps {
  /** Reserve the Add Set button (signed-in layout only). */
  showAddButton?: boolean;
}

/**
 * Placeholders for the browse toolbar's controls; render inside the page's
 * toolbar row. They come in a row of their own, spanning the toolbar, so the
 * skeleton's band of light crosses them in step with the content below.
 */
export function ToolbarSkeleton({ showAddButton = false }: ToolbarSkeletonProps): React.JSX.Element {
  return (
    <div className={`${styles.toolbarRow} skeleton-sheen`}>
      <div className={`skeleton-block ${styles.toggle}`} />
      {showAddButton && <div className={`skeleton-block ${styles.addButton}`} />}
    </div>
  );
}
