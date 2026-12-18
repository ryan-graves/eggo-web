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
