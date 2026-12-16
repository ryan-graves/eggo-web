import { fireEvent, render, screen, within } from '@testing-library/react';
import { CAROUSEL_MAX_CARDS, SetCarousel } from './SetCarousel';
import type { LegoSet } from '@/types';

jest.mock('next/link', () => ({
  __esModule: true,
  default: function MockLink({
    children,
    href,
    ...rest
  }: {
    children: React.ReactNode;
    href: string;
  }) {
    return (
      <a href={href} {...rest}>
        {children}
      </a>
    );
  },
}));

jest.mock('@/components/SetCard', () => ({
  SetCard: ({ set }: { set: LegoSet }) => <article data-card="card">{set.name}</article>,
}));

jest.mock('@/components/SetPlate', () => ({
  SetPlate: ({ set }: { set: LegoSet }) => <article data-card="plate">{set.name}</article>,
}));

function makeSets(count: number): LegoSet[] {
  return Array.from({ length: count }, (_, i) => ({
    id: `set-${i}`,
    collectionId: 'collection-1',
    setNumber: `${10000 + i}`,
    name: `Set ${i}`,
    pieceCount: 100,
    year: 2020,
    theme: 'City',
    subtheme: null,
    imageUrl: null,
    status: 'assembled',
    hasBeenAssembled: true,
    dateReceived: null,
    owners: [],
    dataSource: 'brickset',
    createdAt: '2020-01-01T00:00:00.000Z',
    updatedAt: '2020-01-01T00:00:00.000Z',
  }));
}

/** Three columns: the desktop grid shows two rows of them. */
const DESKTOP = '200px 200px 200px';
const DESKTOP_VISIBLE = 6;
/** What the track computes to while it is the phone carousel. */
const PHONE = 'none';

/** The component reads its layout from the track's computed grid columns. */
function setLayout(gridTemplateColumns: string): void {
  const original = window.getComputedStyle.bind(window);
  jest.spyOn(window, 'getComputedStyle').mockImplementation((element, pseudo) => {
    const style = original(element, pseudo);
    return new Proxy(style, {
      get: (target, property) =>
        property === 'gridTemplateColumns'
          ? gridTemplateColumns
          : Reflect.get(target, property, target),
    });
  });
}

function cards(): HTMLElement[] {
  return screen.queryAllByRole('article');
}

beforeAll(() => {
  window.ResizeObserver = class {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
  };
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('SetCarousel on the desktop grid', () => {
  beforeEach(() => setLayout(DESKTOP));

  it('counts the sets it leaves out when there is nowhere to see them all', () => {
    render(<SetCarousel title="In Progress" sets={makeSets(10)} />);

    expect(cards()).toHaveLength(DESKTOP_VISIBLE);
    expect(screen.getByText('+4 more')).toBeInTheDocument();
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('links to the whole section instead of counting when it can', () => {
    render(<SetCarousel title="On Display" sets={makeSets(10)} viewAllHref="/all?status=assembled" />);

    expect(screen.getByRole('link', { name: 'View All' })).toHaveAttribute(
      'href',
      '/all?status=assembled'
    );
    expect(screen.queryByText(/more$/)).not.toBeInTheDocument();
  });

  it('offers View All as a button where there is no URL to link to', () => {
    const onViewAll = jest.fn();
    render(<SetCarousel title="On Display" sets={makeSets(10)} onViewAll={onViewAll} />);

    fireEvent.click(screen.getByRole('button', { name: 'View All' }));

    expect(onViewAll).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
    expect(screen.queryByText(/more$/)).not.toBeInTheDocument();
  });

  it('says nothing when every set is on screen', () => {
    render(<SetCarousel title="In Progress" sets={makeSets(DESKTOP_VISIBLE)} />);

    expect(cards()).toHaveLength(DESKTOP_VISIBLE);
    expect(screen.queryByText(/more$/)).not.toBeInTheDocument();
  });

  it('does not count the picks a sample leaves out', () => {
    render(<SetCarousel title="Discover Something New" sets={makeSets(10)} isSample />);

    expect(cards()).toHaveLength(DESKTOP_VISIBLE);
    expect(screen.queryByText(/more$/)).not.toBeInTheDocument();
  });

  it('has no trailing tile: the header carries the link or the count', () => {
    render(<SetCarousel title="On Display" sets={makeSets(40)} viewAllHref="/all?status=assembled" />);

    expect(screen.getAllByRole('link')).toHaveLength(1);
    expect(screen.queryByText(/^See all/)).not.toBeInTheDocument();
  });
});

describe('SetCarousel as the phone carousel', () => {
  beforeEach(() => setLayout(PHONE));

  it('shows every set of a section within the cap', () => {
    render(<SetCarousel title="On Display" sets={makeSets(CAROUSEL_MAX_CARDS)} />);

    expect(cards()).toHaveLength(CAROUSEL_MAX_CARDS);
    expect(screen.queryByText(/more$/)).not.toBeInTheDocument();
  });

  it('caps a longer section and ends on a link to all of it', () => {
    render(
      <SetCarousel title="Biggest Builds" sets={makeSets(40)} viewAllHref="/all?sort=pieceCount&dir=desc" />
    );

    expect(cards()).toHaveLength(CAROUSEL_MAX_CARDS);
    const tile = screen.getByRole('link', { name: 'See all 40 sets in Biggest Builds' });
    expect(tile).toHaveTextContent('See all 40');
    expect(tile).toHaveAttribute('href', '/all?sort=pieceCount&dir=desc');
    // The tile closes the track, after the last card.
    const track = cards()[0].parentElement!.parentElement!;
    expect(within(track.lastElementChild as HTMLElement).getByRole('link')).toBe(tile);
    expect(screen.getByRole('link', { name: 'View All' })).toBeInTheDocument();
  });

  it('ends on a button where there is no URL to link to', () => {
    const onViewAll = jest.fn();
    render(<SetCarousel title="Biggest Builds" sets={makeSets(40)} onViewAll={onViewAll} />);

    fireEvent.click(screen.getByRole('button', { name: 'See all 40 sets in Biggest Builds' }));

    expect(onViewAll).toHaveBeenCalledTimes(1);
  });

  it('ends on a plain count when there is nowhere to see the rest', () => {
    render(<SetCarousel title="Newest Releases" sets={makeSets(40)} />);

    expect(cards()).toHaveLength(CAROUSEL_MAX_CARDS);
    // Once in the header, once as the closing tile.
    expect(screen.getAllByText('+28 more')).toHaveLength(2);
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('ends the featured carousel the same way', () => {
    render(<SetCarousel title="In Progress" sets={makeSets(14)} display="featured" />);

    expect(cards()).toHaveLength(CAROUSEL_MAX_CARDS);
    expect(cards()[0]).toHaveAttribute('data-card', 'plate');
    expect(screen.getAllByText('+2 more')).toHaveLength(2);
  });

  it('caps a sample without a tile or a count', () => {
    render(<SetCarousel title="Discover Something New" sets={makeSets(24)} isSample />);

    expect(cards()).toHaveLength(CAROUSEL_MAX_CARDS);
    expect(screen.queryByText(/more$/)).not.toBeInTheDocument();
    expect(screen.queryByText(/^See all/)).not.toBeInTheDocument();
  });
});
