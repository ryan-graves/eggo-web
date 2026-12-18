import { render, screen } from '@testing-library/react';
import { BrowseSkeleton } from './BrowseSkeleton';
import type { HomeSectionConfig } from '@/types';

const SECTIONS: HomeSectionConfig[] = [
  { type: 'theme', themeName: 'Star Wars', display: 'gallery' },
  { type: 'theme', themeName: 'City', display: 'featured' },
];

describe('BrowseSkeleton', () => {
  it('announces loading for the All Sets view', () => {
    render(<BrowseSkeleton view="all" />);

    expect(screen.getByRole('status', { name: 'Loading…' })).toBeInTheDocument();
  });

  it('announces loading for the Home view', () => {
    render(<BrowseSkeleton view="home" />);

    expect(screen.getByRole('status', { name: 'Loading…' })).toBeInTheDocument();
  });

  it('draws one placeholder section per saved home section', () => {
    const { container: saved } = render(<BrowseSkeleton view="home" sections={SECTIONS} />);
    const { container: single } = render(
      <BrowseSkeleton view="home" sections={SECTIONS.slice(0, 1)} />
    );

    const status = (root: HTMLElement): Element => root.querySelector('[role="status"]')!;
    expect(status(saved).children).toHaveLength(2);
    expect(status(single).children).toHaveLength(1);
  });

  it('draws as many cards as a remembered section held, up to two rows', () => {
    const cards = (count: number | undefined): number =>
      render(
        <BrowseSkeleton view="home" sections={[{ display: 'standard', count }]} />
      ).container.querySelectorAll('[role="status"] > div > div:last-child > div').length;

    expect(cards(3)).toBe(3);
    expect(cards(200)).toBe(cards(undefined));
    expect(cards(undefined)).toBeGreaterThan(3);
  });
});

describe('BrowseSkeleton standing in for a scrolled page', () => {
  const MANY: HomeSectionConfig[] = Array.from({ length: 5 }, () => ({ type: 'recently_added' }));
  let scrollTo: jest.SpyInstance;

  beforeEach(() => {
    sessionStorage.clear();
    window.history.replaceState(null, '', '/all');
    Object.defineProperty(window, 'innerHeight', { value: 800, configurable: true });
    Object.defineProperty(window, 'innerWidth', { value: 390, configurable: true });
    scrollTo = jest.spyOn(window, 'scrollTo').mockImplementation(() => undefined);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('leaves the page alone when there is no position to stand in for', () => {
    render(<BrowseSkeleton view="all" />);
    render(<BrowseSkeleton view="home" sections={MANY} />);

    expect(scrollTo).not.toHaveBeenCalled();
  });

  it('scrolls Home to the position and draws every section', () => {
    const { container } = render(<BrowseSkeleton view="home" sections={MANY} scrollTop={1500} />);

    expect(scrollTo).toHaveBeenCalledWith({ top: 1500, behavior: 'instant' });
    const status = container.querySelector<HTMLElement>('[role="status"]')!;
    expect(status.children).toHaveLength(5);
    // Tall enough that the position can't be clamped.
    expect(status.style.minHeight).toBe('2300px');
  });

  it('scrolls only once, however the saved position changes afterwards', () => {
    const { rerender } = render(<BrowseSkeleton view="home" sections={MANY} scrollTop={1500} />);
    rerender(<BrowseSkeleton view="home" sections={MANY} scrollTop={1620} />);

    expect(scrollTo).toHaveBeenCalledTimes(1);
  });

  it('draws the All Sets rows the grid remembered, short ones with one line of name', () => {
    // Every box is a full card tall, so a remembered row under that is short.
    jest
      .spyOn(Element.prototype, 'getBoundingClientRect')
      .mockReturnValue({ top: 0, height: 300, width: 170 } as DOMRect);
    sessionStorage.setItem(
      'eggo_grid_rows:/all',
      JSON.stringify({
        scrollY: 3000,
        width: 390,
        rows: [
          [2800, 300],
          [3110, 281],
          [3401, 300],
        ],
      })
    );

    const { container } = render(<BrowseSkeleton view="all" scrollTop={3000} />);

    expect(scrollTo).toHaveBeenCalledWith({ top: 3000, behavior: 'instant' });
    const grid = container.querySelector<HTMLElement>('[role="status"] > div:last-child')!;
    expect(grid.style.paddingTop).toBe('2800px');
    expect(grid.style.gridTemplateRows).toBe('300px 281px 300px');
    // jsdom lays out one column: one card per row.
    const nameLines = Array.from(grid.children).map(
      (card) => card.children[1].children[0].children.length
    );
    expect(nameLines).toEqual([2, 1, 2]);
  });

  it('spaces All Sets rows evenly when the grid remembered nothing', () => {
    jest
      .spyOn(Element.prototype, 'getBoundingClientRect')
      .mockReturnValue({ top: 0, height: 300, width: 170 } as DOMRect);

    const { container } = render(<BrowseSkeleton view="all" scrollTop={3000} />);

    const grid = container.querySelector<HTMLElement>('[role="status"] > div:last-child')!;
    // Rows of 300: the one at 3000 is the 11th, a screen (3 rows) is kept above
    // it, and the screen ends in the 13th.
    expect(grid.style.paddingTop).toBe('2100px');
    expect(grid.children).toHaveLength(6);
    expect(scrollTo).toHaveBeenCalledWith({ top: 3000, behavior: 'instant' });
  });
});
