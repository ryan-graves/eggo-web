/**
 * Where the rows of the All Sets grid sat around the screen when the page was
 * last left (reloaded, closed, put in the background): geometry only, nothing
 * about the sets. A row is a text line shorter when every name in it fits on
 * one line, so rows can't be placed by counting from the top; on a phone a
 * third of them are short and a guess is a hundred pixels out twenty rows
 * down. With this the skeleton of a page that reopens scrolled down
 * (AllSetsSkeleton) draws the rows exactly where the cards will be.
 */

/** A row of the grid: its top in the document and its height, in px. */
export type GridRow = [top: number, height: number];

interface StoredGridRows {
  /** The scroll position and viewport width the rows were measured at. */
  scrollY: number;
  width: number;
  rows: GridRow[];
}

/** sessionStorage key prefix; one entry per pathname, like scroll memory. */
const GRID_ROWS_PREFIX = 'eggo_grid_rows:';

function round(value: number): number {
  return Math.round(value * 10) / 10;
}

/**
 * The rows from a screen above the viewport to a screen below it. Children of
 * a grid row share a top, so each new top starts a row.
 */
export function measureGridRows(grid: HTMLElement): GridRow[] {
  const from = window.scrollY - window.innerHeight;
  const to = window.scrollY + 2 * window.innerHeight;
  const rows: GridRow[] = [];
  let rowTop: number | null = null;

  for (const child of Array.from(grid.children)) {
    const box = child.getBoundingClientRect();
    if (box.width === 0) continue;
    const top = box.top + window.scrollY;
    if (rowTop !== null && Math.abs(top - rowTop) < 1) continue;
    rowTop = top;
    if (top + box.height < from) continue;
    if (top > to) break;
    rows.push([round(top), round(box.height)]);
  }

  return rows;
}

export function storeGridRows(grid: HTMLElement): void {
  try {
    const stored: StoredGridRows = {
      scrollY: Math.round(window.scrollY),
      width: window.innerWidth,
      rows: measureGridRows(grid),
    };
    sessionStorage.setItem(
      `${GRID_ROWS_PREFIX}${window.location.pathname}`,
      JSON.stringify(stored)
    );
  } catch {
    // Storage unavailable: the skeleton falls back to evenly spaced rows.
  }
}

function isGridRow(value: unknown): value is GridRow {
  return (
    Array.isArray(value) &&
    value.length === 2 &&
    value.every((part) => typeof part === 'number' && Number.isFinite(part) && part >= 0)
  );
}

/**
 * The remembered rows, if they were measured at this scroll position and
 * viewport width; null otherwise (nothing stored, another position, a resized
 * window), and the skeleton spaces its rows evenly.
 */
export function readGridRows(scrollTop: number): GridRow[] | null {
  try {
    const raw = sessionStorage.getItem(`${GRID_ROWS_PREFIX}${window.location.pathname}`);
    if (!raw) return null;
    const stored = JSON.parse(raw) as Partial<StoredGridRows> | null;
    if (
      !stored ||
      stored.width !== window.innerWidth ||
      typeof stored.scrollY !== 'number' ||
      Math.abs(stored.scrollY - scrollTop) > 1 ||
      !Array.isArray(stored.rows) ||
      stored.rows.length === 0 ||
      !stored.rows.every(isGridRow)
    ) {
      return null;
    }
    return stored.rows;
  } catch {
    return null;
  }
}
