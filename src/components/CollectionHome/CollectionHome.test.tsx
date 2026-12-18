import { fireEvent, render, screen } from '@testing-library/react';
import { CollectionHome } from './CollectionHome';
import { parseHomeSkeleton, readStoredHomeSkeleton } from '@/lib/homeSkeletonMemory';
import type { HomeSectionConfig, LegoSet, SetStatus } from '@/types';

jest.mock('next/link', () => ({
  __esModule: true,
  default: function MockLink({
    children,
    href,
    className,
  }: {
    children: React.ReactNode;
    href: string;
    className?: string;
  }) {
    return (
      <a href={href} className={className}>
        {children}
      </a>
    );
  },
}));

// Stands in for the carousel: shows what each section was told about "View All".
jest.mock('@/components/SetCarousel', () => ({
  SetCarousel: ({
    title,
    viewAllHref,
    onViewAll,
    isSample,
  }: {
    title: string;
    viewAllHref?: string;
    onViewAll?: () => void;
    isSample?: boolean;
  }) => (
    <section aria-label={title} data-sample={isSample ? 'true' : 'false'}>
      {viewAllHref && <a href={viewAllHref}>View All</a>}
      {onViewAll && (
        <button type="button" onClick={onViewAll}>
          View All
        </button>
      )}
    </section>
  ),
}));

jest.mock('@/components/HomeSectionsSheet', () => ({
  HomeSectionsSheet: () => null,
}));

describe('CollectionHome empty collection', () => {
  it('links a member to add their first set', () => {
    render(<CollectionHome sets={[]} onSaveSections={jest.fn()} />);

    expect(screen.getByText('Your collection is empty.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Add Set' })).toHaveAttribute('href', '/add-set');
  });

  it('never offers to add a set on a read-only public page', () => {
    render(<CollectionHome sets={[]} readOnly linkPrefix="/share/abc123/set" />);

    expect(screen.getByText('This collection is empty.')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Add Set' })).not.toBeInTheDocument();
  });

  it('never offers to add a set when cards link into a share page', () => {
    render(<CollectionHome sets={[]} linkPrefix="/share/abc123/set" />);

    expect(screen.queryByRole('link', { name: 'Add Set' })).not.toBeInTheDocument();
  });
});

describe('CollectionHome view all', () => {
  const STATUSES: SetStatus[] = ['unopened', 'in_progress', 'assembled', 'disassembled'];
  const sets: LegoSet[] = STATUSES.map((status, i) => ({
    id: `set-${i}`,
    collectionId: 'collection-1',
    setNumber: `${10000 + i}`,
    name: `Set ${i}`,
    pieceCount: 100 + i,
    year: 2020,
    theme: 'Star Wars',
    subtheme: null,
    imageUrl: null,
    status,
    hasBeenAssembled: false,
    dateReceived: '2024-01-01',
    owners: [],
    dataSource: 'brickset',
    createdAt: '2020-01-01T00:00:00.000Z',
    updatedAt: '2020-01-01T00:00:00.000Z',
  }));
  const sections: HomeSectionConfig[] = [
    { type: 'in_progress' },
    { type: 'discover' },
    { type: 'recently_added' },
    { type: 'largest' },
    { type: 'smallest' },
    { type: 'newest_year' },
    { type: 'oldest_year' },
    { type: 'assembled' },
    { type: 'theme', themeName: 'Star Wars' },
  ];
  const section = (title: string): HTMLElement => screen.getByRole('region', { name: title });
  const linkIn = (title: string): HTMLElement | null => section(title).querySelector('a');
  const buttonIn = (title: string): HTMLElement | null => section(title).querySelector('button');

  it('links each section All Sets can express to its query', () => {
    render(<CollectionHome sets={sets} sections={sections} onSaveSections={jest.fn()} />);

    expect(linkIn('Recently Added')).toHaveAttribute('href', '/all?sort=dateReceived&dir=desc');
    expect(linkIn('Biggest Builds')).toHaveAttribute('href', '/all?sort=pieceCount&dir=desc');
    expect(linkIn('Quick Builds')).toHaveAttribute('href', '/all?sort=pieceCount&dir=asc');
    expect(linkIn('On Display')).toHaveAttribute('href', '/all?status=assembled');
    expect(linkIn('Star Wars')).toHaveAttribute('href', '/all?theme=Star%20Wars');
  });

  it('leaves the sections All Sets cannot express without a link', () => {
    render(<CollectionHome sets={sets} sections={sections} onSaveSections={jest.fn()} />);

    ['In Progress', 'Discover Something New', 'Newest Releases', 'Vintage Collection'].forEach(
      (title) => {
        expect(linkIn(title)).toBeNull();
        expect(buttonIn(title)).toBeNull();
      }
    );
  });

  it('tells the carousel which sections are picks', () => {
    render(<CollectionHome sets={sets} sections={sections} onSaveSections={jest.fn()} />);

    expect(section('Discover Something New')).toHaveAttribute('data-sample', 'true');
    expect(section('In Progress')).toHaveAttribute('data-sample', 'false');
    expect(section('Newest Releases')).toHaveAttribute('data-sample', 'false');
  });

  it('never links to /all from a read-only page', () => {
    render(<CollectionHome sets={sets} sections={sections} readOnly linkPrefix="/share/abc123/set" />);

    expect(screen.queryByRole('link')).not.toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('hands the query to the page instead of linking when the page opens All Sets itself', () => {
    const onViewAll = jest.fn();
    render(
      <CollectionHome
        sets={sets}
        sections={sections}
        readOnly
        linkPrefix="/share/abc123/set"
        onViewAll={onViewAll}
      />
    );

    expect(screen.queryByRole('link')).not.toBeInTheDocument();
    fireEvent.click(buttonIn('Biggest Builds')!);
    expect(onViewAll).toHaveBeenLastCalledWith('sort=pieceCount&dir=desc');
    fireEvent.click(buttonIn('On Display')!);
    expect(onViewAll).toHaveBeenLastCalledWith('status=assembled');
    expect(buttonIn('In Progress')).toBeNull();
  });

  it('offers no status view where status is hidden, since All Sets would not apply it', () => {
    render(
      <CollectionHome
        sets={sets}
        sections={sections}
        readOnly
        hideStatus
        linkPrefix="/share/abc123/set"
        onViewAll={jest.fn()}
      />
    );

    expect(buttonIn('On Display')).toBeNull();
    expect(buttonIn('Biggest Builds')).not.toBeNull();
    expect(buttonIn('Star Wars')).not.toBeNull();
  });
});

describe('CollectionHome skeleton memory', () => {
  const set = (id: string, status: SetStatus): LegoSet => ({
    id,
    collectionId: 'collection-1',
    setNumber: id,
    name: `Set ${id}`,
    pieceCount: 100,
    year: 2020,
    theme: 'Star Wars',
    subtheme: null,
    imageUrl: null,
    status,
    hasBeenAssembled: false,
    dateReceived: '2024-01-01',
    owners: [],
    dataSource: 'brickset',
    createdAt: '2020-01-01T00:00:00.000Z',
    updatedAt: '2020-01-01T00:00:00.000Z',
  });
  const sets = [set('1', 'assembled'), set('2', 'assembled'), set('3', 'unopened')];
  const sections: HomeSectionConfig[] = [
    { type: 'in_progress' },
    { type: 'assembled', display: 'featured' },
    { type: 'recently_added' },
  ];

  afterEach(() => {
    window.localStorage.clear();
  });

  it('remembers the sections it drew, with their counts, for the next skeleton', () => {
    render(<CollectionHome sets={sets} sections={sections} onSaveSections={jest.fn()} />);

    // In Progress has no sets, so it isn't drawn and isn't remembered.
    expect(parseHomeSkeleton(readStoredHomeSkeleton())).toEqual([
      { display: 'featured', count: 2 },
      { display: 'standard', count: 3 },
    ]);
  });

  it('leaves the memory alone on a public page', () => {
    render(<CollectionHome sets={sets} sections={sections} readOnly />);

    expect(readStoredHomeSkeleton()).toBeNull();
  });
});
