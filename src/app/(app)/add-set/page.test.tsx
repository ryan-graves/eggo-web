import { render, screen, fireEvent, act, within } from '@testing-library/react';
import AddSetPage from './page';
import { useCollection } from '@/hooks/useCollection';
import { getSetDataProvider } from '@/lib/providers';
import type { Collection, SetLookupResult } from '@/types';

jest.mock('next/navigation', () => ({
  useRouter: () => ({ push: jest.fn(), prefetch: jest.fn(), back: jest.fn() }),
}));

jest.mock('next/image', () => ({
  __esModule: true,
  default: function MockImage({ src, alt }: { src: string; alt: string }) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={src} alt={alt} />;
  },
}));

jest.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'user-1' } }) }));
jest.mock('@/hooks/useCollection', () => ({ useCollection: jest.fn() }));
jest.mock('@/lib/supabase', () => ({
  createSet: jest.fn(),
  findSetsByNumber: jest.fn().mockResolvedValue([]),
}));
jest.mock('@/lib/providers', () => ({ getSetDataProvider: jest.fn() }));
jest.mock('@/lib/image', () => ({ removeImageBackground: jest.fn() }));
jest.mock('sonner', () => ({ toast: { error: jest.fn(), success: jest.fn() } }));

const mockUseCollection = useCollection as jest.MockedFunction<typeof useCollection>;
const mockGetProvider = getSetDataProvider as jest.MockedFunction<typeof getSetDataProvider>;

const COLLECTION = {
  id: 'collection-1',
  name: 'Home',
  owners: ['Ryan', 'Alyssa'],
  memberUserIds: ['user-1'],
} as Collection;

// No image, so moving to the details step doesn't start background removal.
const RESULT: SetLookupResult = {
  setNumber: '60241-1',
  name: 'Police Dog Unit',
  year: 2020,
  pieceCount: 67,
  theme: 'City',
  subtheme: 'Police',
  imageUrl: null,
  retailPrice: 19.99,
  dataSource: 'brickset',
};

function deferred<T>(): { promise: Promise<T>; resolve: (value: T) => void } {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((r) => {
    resolve = r;
  });
  return { promise, resolve };
}

function renderPage(lookupSet: jest.Mock): void {
  mockGetProvider.mockReturnValue({ lookupSet } as unknown as ReturnType<
    typeof getSetDataProvider
  >);
  mockUseCollection.mockReturnValue({
    activeCollection: COLLECTION,
    isInitializing: false,
  } as unknown as ReturnType<typeof useCollection>);
  render(<AddSetPage />);
}

function typeSetNumber(value: string): void {
  fireEvent.change(screen.getByLabelText('Set Number'), { target: { value } });
}

describe('AddSetPage lookup step', () => {
  it('holds a disabled Next in the footer until a set has been found', async () => {
    renderPage(jest.fn().mockResolvedValue(RESULT));

    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled();

    typeSetNumber('60241');
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Lookup' }));
    });

    expect(screen.getByRole('heading', { name: 'Police Dog Unit' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Next' })).toBeEnabled();
  });

  it('disables Next again when the number is edited after a lookup', async () => {
    renderPage(jest.fn().mockResolvedValue(RESULT));

    typeSetNumber('60241');
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Lookup' }));
    });
    typeSetNumber('6024');

    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled();
  });

  it('keeps the Lookup label while a lookup runs, marked busy', async () => {
    const pending = deferred<SetLookupResult | null>();
    renderPage(jest.fn().mockReturnValue(pending.promise));

    typeSetNumber('60241');
    fireEvent.click(screen.getByRole('button', { name: 'Lookup' }));

    const button = screen.getByRole('button', { name: 'Lookup' });
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute('aria-busy', 'true');
    expect(screen.getByRole('status', { name: 'Looking up set' })).toBeInTheDocument();

    await act(async () => {
      pending.resolve(RESULT);
    });

    expect(screen.getByRole('button', { name: 'Lookup' })).toHaveAttribute('aria-busy', 'false');
  });

  it('reports a failed lookup as an alert tied to the field', async () => {
    renderPage(jest.fn().mockResolvedValue(null));

    typeSetNumber('99999');
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Lookup' }));
    });

    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent('Set not found. Please check the number and try again.');
    expect(alert).toHaveClass('form-error');
    expect(screen.getByLabelText('Set Number')).toHaveAttribute('aria-describedby', alert.id);
    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled();
  });
});

describe('AddSetPage details step', () => {
  it('shows the shared status labels as a pressed-state chip group', async () => {
    renderPage(jest.fn().mockResolvedValue(RESULT));

    typeSetNumber('60241');
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Lookup' }));
    });
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));

    expect(screen.getByRole('group', { name: 'Status' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Unopened' })).toHaveAttribute(
      'aria-pressed',
      'true'
    );
    expect(screen.getByRole('button', { name: 'In Progress' })).toHaveAttribute(
      'aria-pressed',
      'false'
    );
    expect(screen.getByLabelText('Set number 60241-1')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Add Set' })).toBeEnabled();
  });
});

describe('AddSetPage action bar', () => {
  it("keeps both steps' actions in the pinned action bar", async () => {
    renderPage(jest.fn().mockResolvedValue(RESULT));

    const bar = screen.getByRole('contentinfo');
    expect(bar).toHaveClass('action-bar', 'glass-regular');
    expect(within(bar).getByRole('button', { name: 'Cancel' })).toBeInTheDocument();
    expect(within(bar).getByRole('button', { name: 'Next' })).toBeInTheDocument();

    typeSetNumber('60241');
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Lookup' }));
    });
    fireEvent.click(within(bar).getByRole('button', { name: 'Next' }));

    expect(within(bar).getByRole('button', { name: 'Cancel' })).toBeInTheDocument();
    expect(within(bar).getByRole('button', { name: 'Add Set' })).toHaveAttribute(
      'form',
      'add-set-form'
    );
  });
});
