'use client';

import { useLayoutEffect, useRef, useState } from 'react';
import { SetCardSkeleton } from '@/components/SetCardSkeleton';
import { readGridRows } from '@/lib/gridRowMemory';
import { useSkeletonScroll } from './useSkeletonScroll';
import styles from './BrowseSkeleton.module.css';

interface AllSetsSkeletonProps {
  hideStatus: boolean;
  /** The scroll position to stand in for; 0 draws the top of the page. */
  scrollTop: number;
}

/** Two rows of the grid on a wide screen; phones show the first six. */
const CARD_COUNT = 12;

/** The rows drawn for a page that opens scrolled down. */
interface GridWindow {
  /** Height of everything in the grid above the first row drawn. */
  offset: number;
  columns: number;
  /** Each row's height; the ones a line shorter than a full card are `short`. */
  rows: { height: number; short: boolean }[];
}

/**
 * The rows around the screen at `scrollTop`: the ones the grid remembered
 * from when the page was left (lib/gridRowMemory), or, without those, evenly
 * spaced rows a full card tall. Either way the rows further up are stood in
 * for by their height alone, so the skeleton stays small however far down
 * the page was left.
 */
function measureGridWindow(grid: HTMLElement, scrollTop: number): GridWindow | null {
  const card = grid.firstElementChild;
  if (!card) return null;

  const style = getComputedStyle(grid);
  const columns = style.gridTemplateColumns.split(' ').length;
  const cardHeight = card.getBoundingClientRect().height;
  const pitch = cardHeight + (parseFloat(style.rowGap) || 0);
  if (!(pitch > 0)) return null;
  const gridTop = grid.getBoundingClientRect().top + window.scrollY;

  const remembered = readGridRows(scrollTop);
  if (remembered) {
    return {
      offset: Math.max(0, remembered[0][0] - gridTop),
      columns,
      rows: remembered.map(([, height]) => ({ height, short: height < cardHeight - 1 })),
    };
  }

  const rowAt = (y: number): number => Math.max(0, Math.floor((y - gridTop) / pitch));
  const firstRow = Math.max(0, rowAt(scrollTop) - Math.ceil(window.innerHeight / pitch));
  const lastRow = rowAt(scrollTop + window.innerHeight);
  return {
    offset: firstRow * pitch,
    columns,
    rows: Array.from({ length: lastRow - firstRow + 1 }, () => ({
      height: cardHeight,
      short: false,
    })),
  };
}

/**
 * Mirrors SetList: the glass filter bar (pinned, like the real one), the
 * stats line, and the card grid.
 */
export function AllSetsSkeleton({ hideStatus, scrollTop }: AllSetsSkeletonProps): React.JSX.Element {
  const regionRef = useRef<HTMLDivElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const [gridWindow, setGridWindow] = useState<GridWindow | null>(null);
  const [isMeasured, setIsMeasured] = useState(false);

  // Measured from the first screen of cards, before anything is painted.
  useLayoutEffect(() => {
    if (scrollTop <= 0 || isMeasured || !gridRef.current) return;
    setGridWindow(measureGridWindow(gridRef.current, scrollTop));
    setIsMeasured(true);
  }, [scrollTop, isMeasured]);

  useSkeletonScroll(regionRef, scrollTop, isMeasured);

  return (
    <div
      ref={regionRef}
      className={`${styles.allSets} skeleton-sheen`}
      role="status"
      aria-label="Loading…"
    >
      <div className={`${styles.filterBar} glass-host vt-filter-bar`}>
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

      {gridWindow ? (
        <div
          ref={gridRef}
          className={`${styles.grid} ${styles.gridWindow}`}
          style={{
            paddingTop: gridWindow.offset,
            gridTemplateRows: gridWindow.rows.map((row) => `${row.height}px`).join(' '),
          }}
        >
          {gridWindow.rows.flatMap((row, r) =>
            Array.from({ length: gridWindow.columns }).map((_, c) => (
              <SetCardSkeleton key={`${r}-${c}`} hideStatus={hideStatus} shortName={row.short} />
            ))
          )}
        </div>
      ) : (
        <div ref={gridRef} className={styles.grid}>
          {Array.from({ length: CARD_COUNT }).map((_, i) => (
            <SetCardSkeleton key={i} hideStatus={hideStatus} />
          ))}
        </div>
      )}
    </div>
  );
}
