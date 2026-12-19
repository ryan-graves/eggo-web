import { measureGridRows, readGridRows, storeGridRows } from './gridRowMemory';

const VIEWPORT = 800;

/** A grid of `rows` × 2 cards; row r sits at `tops[r]` in the document. */
function makeGrid(rows: { top: number; height: number }[], scrollY: number): HTMLElement {
  const grid = document.createElement('div');
  for (const row of rows) {
    for (let column = 0; column < 2; column += 1) {
      const card = document.createElement('div');
      card.getBoundingClientRect = () =>
        ({ top: row.top - scrollY, height: row.height, width: 170 }) as DOMRect;
      grid.append(card);
    }
  }
  return grid;
}

function setViewport(scrollY: number, width: number = 390): void {
  Object.defineProperty(window, 'scrollY', { value: scrollY, configurable: true });
  Object.defineProperty(window, 'innerHeight', { value: VIEWPORT, configurable: true });
  Object.defineProperty(window, 'innerWidth', { value: width, configurable: true });
}

const ROWS = Array.from({ length: 20 }, (_, i) => ({
  top: 300 + i * 310,
  height: i % 3 === 0 ? 284.2 : 303.4,
}));

describe('gridRowMemory', () => {
  beforeEach(() => {
    sessionStorage.clear();
    window.history.replaceState(null, '', '/all');
  });

  it('measures one entry per row, from a screen above the viewport to a screen below', () => {
    setViewport(3000);

    const rows = measureGridRows(makeGrid(ROWS, 3000));

    // Rows whose box reaches into 2200–4600.
    expect(rows[0]).toEqual([2160, 284.2]);
    expect(rows.at(-1)).toEqual([4330, 303.4]);
    expect(rows).toHaveLength(8);
  });

  it('skips cards that are not laid out', () => {
    setViewport(0);
    const grid = makeGrid(ROWS.slice(0, 2), 0);
    const hidden = document.createElement('div');
    hidden.getBoundingClientRect = () => ({ top: 0, height: 0, width: 0 }) as DOMRect;
    grid.prepend(hidden);

    expect(measureGridRows(grid)).toEqual([
      [300, 284.2],
      [610, 303.4],
    ]);
  });

  it('gives back the rows stored at the same scroll position and width', () => {
    setViewport(3000);
    storeGridRows(makeGrid(ROWS, 3000));

    expect(readGridRows(3000)).toHaveLength(8);
  });

  it('gives nothing for another scroll position, width, or page', () => {
    setViewport(3000);
    storeGridRows(makeGrid(ROWS, 3000));

    expect(readGridRows(2500)).toBeNull();

    setViewport(3000, 1280);
    expect(readGridRows(3000)).toBeNull();

    setViewport(3000);
    window.history.replaceState(null, '', '/share/abc');
    expect(readGridRows(3000)).toBeNull();
  });

  it('gives nothing for a stored value it cannot use', () => {
    setViewport(3000);
    sessionStorage.setItem(
      'eggo_grid_rows:/all',
      JSON.stringify({ scrollY: 3000, width: 390, rows: [[10, 'tall']] })
    );
    expect(readGridRows(3000)).toBeNull();

    sessionStorage.setItem('eggo_grid_rows:/all', 'not json');
    expect(readGridRows(3000)).toBeNull();
  });
});
