import { render, screen } from '@testing-library/react';
import SetDetailPage from './page';
import { useCollection } from '@/hooks/useCollection';
import type { LegoSet } from '@/types';

jest.mock('next/navigation', () => ({
  useParams: () => ({ id: 'set-1' }),
  useRouter: () => ({ push: jest.fn(), prefetch: jest.fn(), back: jest.fn() }),
}));

jest.mock('next/image', () => ({
  __esModule: true,
  default: function MockImage({ src, alt }: { src: string; alt: string }) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={src} alt={alt} />;
  },
}));

jest.mock('@/hooks/useCollection', () => ({ useCollection: jest.fn() }));

const mockUseCollection = useCollection as jest.MockedFunction<typeof useCollection>;

function makeSet(setNumber: string, dataSourceId?: string): LegoSet {
  return {
    id: 'set-1',
    collectionId: 'collection-1',
    setNumber,
    dataSourceId,
    name: 'Millennium Falcon',
    pieceCount: 7541,
    year: 2017,
    theme: 'Star Wars',
    subtheme: null,
    imageUrl: null,
    status: 'assembled',
    hasBeenAssembled: true,
    dateReceived: null,
    owners: ['Ryan'],
    dataSource: 'brickset',
    createdAt: '2020-01-01T00:00:00.000Z',
    updatedAt: '2020-01-01T00:00:00.000Z',
  };
}

function renderWithSet(set: LegoSet): void {
  mockUseCollection.mockReturnValue({
    sets: [set],
    isInitializing: false,
    isSwitchingCollection: false,
  } as unknown as ReturnType<typeof useCollection>);
  render(<SetDetailPage />);
}

describe('SetDetailPage Brickset link', () => {
  it('links to the set on Brickset in a new tab', () => {
    renderWithSet(makeSet('75192-1'));

    const link = screen.getByRole('link', { name: 'View on Brickset (opens in a new tab)' });
    expect(link).toHaveAttribute('href', 'https://brickset.com/sets/75192-1');
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  });

  it('uses the provider id so a variant set links to its own page', () => {
    // Both providers store the display number without the variant and keep
    // "number-variant" in dataSourceId.
    renderWithSet(makeSet('6075', '6075-2'));

    expect(
      screen.getByRole('link', { name: 'View on Brickset (opens in a new tab)' })
    ).toHaveAttribute('href', 'https://brickset.com/sets/6075-2');
  });

  it('adds the -1 variant suffix when the stored number lacks one', () => {
    renderWithSet(makeSet('75192'));

    expect(
      screen.getByRole('link', { name: 'View on Brickset (opens in a new tab)' })
    ).toHaveAttribute('href', 'https://brickset.com/sets/75192-1');
  });
});

describe('SetDetailPage prices', () => {
  const priced: Partial<LegoSet> = {
    retailPrice: 849.99,
    marketValueNew: 1088,
    marketValueUsed: 870,
    marketValuesUpdatedAt: '2026-11-16T18:00:00Z',
  };

  it('shows the used market value and original retail for an opened set', () => {
    renderWithSet({ ...makeSet('75313-1'), ...priced });

    expect(screen.getByText('Market value')).toBeInTheDocument();
    expect(screen.getByText('$870')).toBeInTheDocument();
    expect(screen.getByText(/Opened, BrickLink/)).toHaveTextContent('Nov 16, 2026');
    expect(screen.getByText('Original retail')).toBeInTheDocument();
    expect(screen.getByText('$849.99')).toBeInTheDocument();
  });

  it('shows the new market value for a sealed set', () => {
    renderWithSet({ ...makeSet('75313-1'), ...priced, status: 'unopened' });

    expect(screen.getByText('$1,088')).toBeInTheDocument();
    expect(screen.getByText(/Sealed, BrickLink/)).toBeInTheDocument();
  });

  it('shows retail alone when there is no market value', () => {
    renderWithSet({ ...makeSet('75192-1'), retailPrice: 849.99 });

    expect(screen.queryByText('Market value')).not.toBeInTheDocument();
    expect(screen.getByText('$849.99')).toBeInTheDocument();
  });

  it('shows no prices for a set without any', () => {
    renderWithSet(makeSet('75192-1'));

    expect(screen.queryByText('Market value')).not.toBeInTheDocument();
    expect(screen.queryByText('Original retail')).not.toBeInTheDocument();
  });
});

describe('SetDetailPage chrome and states', () => {
  it('offers Edit as a header action', () => {
    renderWithSet(makeSet('75192-1'));

    expect(screen.getByRole('button', { name: 'Edit set' })).toBeInTheDocument();
  });

  it('keeps the header and shows a spinner while the collection loads', () => {
    mockUseCollection.mockReturnValue({
      sets: [],
      isInitializing: true,
      isSwitchingCollection: false,
    } as unknown as ReturnType<typeof useCollection>);
    render(<SetDetailPage />);

    expect(screen.getByRole('button', { name: 'Go back' })).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Loading set…');
    expect(screen.queryByText('Set Not Found')).not.toBeInTheDocument();
  });

  it('waits rather than reporting not found during a collection switch', () => {
    mockUseCollection.mockReturnValue({
      sets: [],
      isInitializing: false,
      isSwitchingCollection: true,
    } as unknown as ReturnType<typeof useCollection>);
    render(<SetDetailPage />);

    expect(screen.getByRole('status')).toHaveTextContent('Loading set…');
    expect(screen.queryByText('Set Not Found')).not.toBeInTheDocument();
  });

  it('shows a way back to the collection when the set is missing', () => {
    mockUseCollection.mockReturnValue({
      sets: [],
      isInitializing: false,
      isSwitchingCollection: false,
    } as unknown as ReturnType<typeof useCollection>);
    render(<SetDetailPage />);

    expect(screen.getByRole('heading', { name: 'Set Not Found' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Go back' })).toBeInTheDocument();
    const link = screen.getByRole('link', { name: 'Back to Collection' });
    expect(link).toHaveAttribute('href', '/home');
    expect(link).toHaveClass('btn-default', 'btn-primary');
  });
});
