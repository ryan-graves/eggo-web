import { render, screen } from '@testing-library/react';
import PublicSetDetailPage from './page';
import { usePublicCollection } from '@/hooks/usePublicCollection';
import type { Collection, LegoSet, PublicViewSettings } from '@/types';

jest.mock('next/navigation', () => ({
  useParams: () => ({ shareToken: 'token-1', setId: 'set-1' }),
  useRouter: () => ({ push: jest.fn(), prefetch: jest.fn(), back: jest.fn() }),
}));

jest.mock('next/image', () => ({
  __esModule: true,
  default: function MockImage({ src, alt }: { src: string; alt: string }) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={src} alt={alt} />;
  },
}));

jest.mock('@/hooks/usePublicCollection', () => ({
  usePublicCollection: jest.fn(),
  PublicCollectionProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

jest.mock('@/components/PublicBanner', () => ({
  PublicBanner: () => null,
}));

const mockUsePublicCollection = usePublicCollection as jest.MockedFunction<
  typeof usePublicCollection
>;

const ALL_VISIBLE: PublicViewSettings = {
  showOwner: true,
  showDateReceived: true,
  showOccasion: true,
  showNotes: true,
  showStatus: true,
  showHomeView: false,
};

const SET: LegoSet = {
  id: 'set-1',
  collectionId: 'collection-1',
  setNumber: '60241',
  name: 'Police Dog Unit',
  pieceCount: 1067,
  year: 2020,
  theme: 'City',
  subtheme: 'Police',
  imageUrl: null,
  status: 'rebuild_in_progress',
  hasBeenAssembled: true,
  dateReceived: '2020-12-25',
  occasion: 'Christmas',
  notes: 'Missing the dog',
  owners: ['Michael'],
  retailPrice: 19.99,
  marketValueNew: 31,
  marketValueUsed: 22,
  marketValuesUpdatedAt: '2026-11-16T18:00:00Z',
  dataSource: 'brickset',
  createdAt: '2020-01-01T00:00:00.000Z',
  updatedAt: '2020-01-01T00:00:00.000Z',
};

function renderPage(
  viewSettings: PublicViewSettings | undefined,
  overrides: Partial<ReturnType<typeof usePublicCollection>> = {}
): void {
  const collection = {
    id: 'collection-1',
    name: 'Shared',
    owners: ['Michael'],
    memberUserIds: [],
    isPublic: true,
    publicViewSettings: viewSettings,
  } as unknown as Collection;
  mockUsePublicCollection.mockReturnValue({
    collection,
    sets: [SET],
    isLoading: false,
    error: null,
    shareToken: 'token-1',
    ...overrides,
  } as ReturnType<typeof usePublicCollection>);
  render(<PublicSetDetailPage />);
}

describe('PublicSetDetailPage', () => {
  it('lays the set out like the owner page: number, name, one metadata line, status', () => {
    renderPage(ALL_VISIBLE);

    expect(screen.getByLabelText('Set number 60241')).toHaveTextContent('#60241');
    // The header title and the page heading both carry the name.
    expect(screen.getAllByRole('heading', { level: 1, name: 'Police Dog Unit' })).toHaveLength(2);
    expect(screen.getByText('1,067 pieces')).toBeInTheDocument();
    expect(screen.getByText('2020')).toBeInTheDocument();
    expect(screen.getByText('City › Police')).toBeInTheDocument();
    expect(screen.getByText('Rebuilding')).toHaveClass('status-badge');
    expect(screen.getByText('Built before')).toBeInTheDocument();
  });

  it('never shows prices or owner-only controls', () => {
    renderPage(ALL_VISIBLE);

    expect(document.body).not.toHaveTextContent('$');
    expect(screen.queryByText('Market value')).not.toBeInTheDocument();
    expect(screen.queryByText('Original retail')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Edit set' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /change status/i })).not.toBeInTheDocument();
  });

  it('shows everything when the collection has no view settings', () => {
    renderPage(undefined);

    expect(screen.getByText('Michael got this on December 25, 2020 for Christmas')).toBeInTheDocument();
    expect(screen.getByText('Missing the dog')).toBeInTheDocument();
    expect(screen.getByText('Rebuilding')).toBeInTheDocument();
  });

  it('hides the owner when showOwner is off', () => {
    renderPage({ ...ALL_VISIBLE, showOwner: false });

    expect(screen.getByText('Got this on December 25, 2020 for Christmas')).toBeInTheDocument();
    expect(document.body).not.toHaveTextContent('Michael');
  });

  it('hides the date when showDateReceived is off', () => {
    renderPage({ ...ALL_VISIBLE, showDateReceived: false });

    expect(screen.getByText('Belongs to Michael — Christmas')).toBeInTheDocument();
    expect(document.body).not.toHaveTextContent('December');
  });

  it('hides the occasion when showOccasion is off', () => {
    renderPage({ ...ALL_VISIBLE, showOccasion: false });

    expect(screen.getByText('Michael got this on December 25, 2020')).toBeInTheDocument();
    expect(document.body).not.toHaveTextContent('Christmas');
  });

  it('hides notes when showNotes is off', () => {
    renderPage({ ...ALL_VISIBLE, showNotes: false });

    expect(screen.queryByText('Missing the dog')).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Notes' })).not.toBeInTheDocument();
  });

  it('hides the status badge when showStatus is off, as the shared list does', () => {
    renderPage({ ...ALL_VISIBLE, showStatus: false });

    expect(screen.queryByText('Rebuilding')).not.toBeInTheDocument();
  });

  it('keeps the header and shows a spinner while loading', () => {
    renderPage(ALL_VISIBLE, { isLoading: true, collection: null, sets: [] });

    expect(screen.getByRole('button', { name: 'Go back' })).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Loading set…');
  });

  it('links back to the shared collection when the set is missing', () => {
    renderPage(ALL_VISIBLE, { sets: [] });

    expect(screen.getByRole('heading', { name: 'Set Not Found' })).toBeInTheDocument();
    const link = screen.getByRole('link', { name: 'Back to Collection' });
    expect(link).toHaveAttribute('href', '/share/token-1');
    expect(link).toHaveClass('btn-default', 'btn-primary');
  });

  it('offers a way to start a collection when the share link is dead', () => {
    renderPage(ALL_VISIBLE, { collection: null, sets: [], error: 'Not found' });

    expect(screen.getByRole('heading', { name: 'Collection Not Found' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Start Your Own Collection' })).toHaveClass(
      'btn-default',
      'btn-primary'
    );
  });
});
