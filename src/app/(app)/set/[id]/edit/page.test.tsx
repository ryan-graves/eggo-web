import { render, screen, fireEvent, act, waitFor, within } from '@testing-library/react';
import EditSetPage from './page';
import { useCollection } from '@/hooks/useCollection';
import { updateSet, deleteSet, refreshSetMetadata } from '@/lib/supabase';
import type { Collection, LegoSet } from '@/types';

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

jest.mock('@/lib/supabase', () => ({
  updateSet: jest.fn(),
  deleteSet: jest.fn(),
  refreshSetMetadata: jest.fn(),
  updateCollection: jest.fn(),
}));

jest.mock('sonner', () => ({ toast: { error: jest.fn(), success: jest.fn() } }));

const mockUseCollection = useCollection as jest.MockedFunction<typeof useCollection>;
const mockUpdateSet = updateSet as jest.MockedFunction<typeof updateSet>;
const mockDeleteSet = deleteSet as jest.MockedFunction<typeof deleteSet>;
const mockRefresh = refreshSetMetadata as jest.MockedFunction<typeof refreshSetMetadata>;

const COLLECTION = {
  id: 'collection-1',
  name: 'Home',
  owners: ['Ryan', 'Alyssa'],
  memberUserIds: ['user-1'],
} as Collection;

function makeSet(overrides: Partial<LegoSet> = {}): LegoSet {
  return {
    id: 'set-1',
    collectionId: 'collection-1',
    setNumber: '75192',
    name: 'Millennium Falcon',
    pieceCount: 7541,
    year: 2017,
    theme: 'Star Wars',
    subtheme: null,
    imageUrl: null,
    status: 'unopened',
    hasBeenAssembled: false,
    dateReceived: null,
    owners: ['Ryan'],
    dataSource: 'brickset',
    createdAt: '2020-01-01T00:00:00.000Z',
    updatedAt: '2020-01-01T00:00:00.000Z',
    ...overrides,
  };
}

function renderWithSet(set: LegoSet): void {
  mockUseCollection.mockReturnValue({
    sets: [set],
    collections: [COLLECTION],
    activeCollection: COLLECTION,
    setActiveCollection: jest.fn(),
    isInitializing: false,
    isSwitchingCollection: false,
  } as unknown as ReturnType<typeof useCollection>);
  render(<EditSetPage />);
}

function deferred<T>(): { promise: Promise<T>; resolve: (value: T) => void } {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((r) => {
    resolve = r;
  });
  return { promise, resolve };
}

beforeEach(() => {
  mockUpdateSet.mockReset();
  mockDeleteSet.mockReset();
  mockRefresh.mockReset();
});

describe('EditSetPage status chips', () => {
  it('uses the shared status labels and marks the current one as pressed', () => {
    renderWithSet(makeSet({ status: 'in_progress' }));

    const group = screen.getByRole('group', { name: 'Status' });
    expect(group).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'In Progress' })).toHaveAttribute(
      'aria-pressed',
      'true'
    );
    expect(screen.getByRole('button', { name: 'Unopened' })).toHaveAttribute(
      'aria-pressed',
      'false'
    );
    expect(screen.queryByRole('button', { name: 'Building' })).not.toBeInTheDocument();
  });

  it('labels the owner chips as a group with pressed state', () => {
    renderWithSet(makeSet());

    expect(screen.getByRole('group', { name: 'Owner' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Ryan' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Alyssa' })).toHaveAttribute('aria-pressed', 'false');
  });
});

describe('EditSetPage "has been assembled" checkbox', () => {
  it('follows the saved value while the status leaves it open', () => {
    renderWithSet(makeSet({ status: 'unopened', hasBeenAssembled: false }));

    const box = screen.getByRole('checkbox', { name: 'Has been assembled before' });
    expect(box).not.toBeChecked();
    expect(box).toBeEnabled();
  });

  it('is checked and locked when the status already implies a build', () => {
    // Saving forces the flag on for these statuses, so an unchecked box here
    // would show a state the save overrules.
    renderWithSet(makeSet({ status: 'assembled', hasBeenAssembled: false }));

    const box = screen.getByRole('checkbox', { name: 'Has been assembled before' });
    expect(box).toBeChecked();
    expect(box).toBeDisabled();
  });

  it('locks and releases as the status chip changes, keeping the manual choice', () => {
    renderWithSet(makeSet({ status: 'unopened', hasBeenAssembled: false }));
    const box = screen.getByRole('checkbox', { name: 'Has been assembled before' });

    fireEvent.click(screen.getByRole('button', { name: 'Disassembled' }));
    expect(box).toBeChecked();
    expect(box).toBeDisabled();

    fireEvent.click(screen.getByRole('button', { name: 'Rebuilding' }));
    expect(box).not.toBeChecked();
    expect(box).toBeEnabled();
  });

  it('saves a manual tick for a status that does not imply a build', async () => {
    mockUpdateSet.mockResolvedValue(undefined as never);
    renderWithSet(makeSet({ status: 'unopened', hasBeenAssembled: false }));

    fireEvent.click(screen.getByRole('checkbox', { name: 'Has been assembled before' }));
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    });

    expect(mockUpdateSet).toHaveBeenCalledWith(
      'set-1',
      expect.objectContaining({ status: 'unopened', hasBeenAssembled: true })
    );
  });
});

describe('EditSetPage action bar', () => {
  it('keeps Delete, Cancel, and Save in the pinned action bar, and the confirmation too', () => {
    renderWithSet(makeSet());

    const bar = screen.getByRole('contentinfo');
    expect(bar).toHaveClass('action-bar', 'glass-regular');
    expect(within(bar).getByRole('button', { name: 'Cancel' })).toBeInTheDocument();
    expect(within(bar).getByRole('button', { name: 'Save' })).toHaveAttribute(
      'form',
      'edit-set-form'
    );

    fireEvent.click(within(bar).getByRole('button', { name: 'Delete' }));

    expect(within(bar).getByRole('group', { name: 'Delete this set?' })).toBeInTheDocument();
  });
});

describe('EditSetPage delete confirmation', () => {
  it('swaps the footer for a confirmation and focuses Cancel', () => {
    renderWithSet(makeSet());

    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));

    expect(screen.getByRole('group', { name: 'Delete this set?' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus();
    expect(screen.queryByRole('button', { name: 'Save' })).not.toBeInTheDocument();
    expect(mockDeleteSet).not.toHaveBeenCalled();
  });

  it('returns to the normal footer, focus on Delete, when cancelled', () => {
    renderWithSet(makeSet());

    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(screen.queryByText('Delete this set?')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Delete' })).toHaveFocus();
    expect(screen.getByRole('button', { name: 'Save' })).toBeInTheDocument();
  });

  it('shows "Deleting…" with both buttons disabled while the delete runs', async () => {
    const pending = deferred<void>();
    mockDeleteSet.mockReturnValue(pending.promise);
    renderWithSet(makeSet());

    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));

    expect(mockDeleteSet).toHaveBeenCalledWith('set-1');
    const confirm = screen.getByRole('button', { name: 'Deleting…' });
    expect(confirm).toBeDisabled();
    expect(confirm).toHaveAttribute('aria-busy', 'true');
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled();

    await act(async () => {
      pending.resolve();
    });
  });

  it('re-enables the confirmation and reports the error when the delete fails', async () => {
    mockDeleteSet.mockRejectedValue(new Error('No permission'));
    renderWithSet(makeSet());

    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
    });

    expect(screen.getByRole('alert')).toHaveTextContent('No permission');
    expect(screen.getByRole('button', { name: 'Delete' })).toBeEnabled();
  });
});

describe('EditSetPage refresh', () => {
  it('keeps the button in place, busy and disabled, while refreshing', async () => {
    const pending = deferred<Awaited<ReturnType<typeof refreshSetMetadata>>>();
    mockRefresh.mockReturnValue(pending.promise);
    renderWithSet(makeSet());

    fireEvent.click(screen.getByRole('button', { name: 'Refresh data' }));

    const busy = screen.getByRole('button', { name: 'Refreshing data' });
    expect(busy).toBeDisabled();
    expect(busy).toHaveAttribute('aria-busy', 'true');

    await act(async () => {
      pending.resolve({ set: makeSet({ name: 'UCS Millennium Falcon' }) } as Awaited<
        ReturnType<typeof refreshSetMetadata>
      >);
    });

    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Refresh data' })).toBeEnabled()
    );
    expect(screen.getByDisplayValue('UCS Millennium Falcon')).toBeInTheDocument();
  });
});

describe('EditSetPage states', () => {
  it('keeps the header and shows a spinner while the collection loads', () => {
    mockUseCollection.mockReturnValue({
      sets: [],
      collections: [],
      activeCollection: null,
      setActiveCollection: jest.fn(),
      isInitializing: true,
      isSwitchingCollection: false,
    } as unknown as ReturnType<typeof useCollection>);
    render(<EditSetPage />);

    expect(screen.getByRole('heading', { name: 'Edit Set' })).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Loading set…');
  });

  it('offers a way back when the set is missing', () => {
    mockUseCollection.mockReturnValue({
      sets: [],
      collections: [COLLECTION],
      activeCollection: COLLECTION,
      setActiveCollection: jest.fn(),
      isInitializing: false,
      isSwitchingCollection: false,
    } as unknown as ReturnType<typeof useCollection>);
    render(<EditSetPage />);

    expect(screen.getByRole('heading', { name: 'Set Not Found' })).toBeInTheDocument();
    const link = screen.getByRole('link', { name: 'Back to Collection' });
    expect(link).toHaveAttribute('href', '/home');
    expect(link).toHaveClass('btn-default', 'btn-primary');
  });
});
