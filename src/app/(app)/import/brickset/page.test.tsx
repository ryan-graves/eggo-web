import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ImportBricksetPage from './page';
import { useCollection } from '@/hooks/useCollection';
import { fetchBricksetOwnedSets, runBricksetImport, type ImportSummary } from '@/lib/import';
import type { BricksetCollectionResponse, BricksetOwnedSet } from '@/types';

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

jest.mock('sonner', () => ({
  toast: Object.assign(jest.fn(), { success: jest.fn(), error: jest.fn() }),
}));

jest.mock('@/components/Header', () => ({
  Header: ({ title }: { title: string }) => <h1>{title}</h1>,
}));

jest.mock('@/hooks/useAuth', () => ({ useAuth: () => ({ user: { id: 'user-1' } }) }));
jest.mock('@/hooks/useCollection', () => ({ useCollection: jest.fn() }));

jest.mock('@/lib/supabase', () => ({
  getSetsForCollection: jest.fn().mockResolvedValue([]),
  getSupabaseClient: jest.fn(),
}));

jest.mock('@/lib/import', () => ({
  ...jest.requireActual('@/lib/import'),
  fetchBricksetOwnedSets: jest.fn(),
  getBricksetLinkStatus: jest.fn().mockResolvedValue({ available: true, linked: false }),
  runBricksetImport: jest.fn(),
}));

const mockUseCollection = useCollection as jest.MockedFunction<typeof useCollection>;
const mockFetchOwnedSets = fetchBricksetOwnedSets as jest.MockedFunction<
  typeof fetchBricksetOwnedSets
>;
const mockRunImport = runBricksetImport as jest.MockedFunction<typeof runBricksetImport>;

const GALAXY_EXPLORER: BricksetOwnedSet = {
  bricksetSetId: 1,
  setNumber: '10497',
  sourceId: '10497-1',
  name: 'Galaxy Explorer',
  year: 2022,
  pieceCount: 1254,
  theme: 'Icons',
  subtheme: null,
  imageUrl: null,
  retailPrice: null,
  quantity: 1,
  notes: null,
};

function mockCollection(state: { isInitializing?: boolean; hasCollection?: boolean }): void {
  const { isInitializing = false, hasCollection = true } = state;
  mockUseCollection.mockReturnValue({
    isInitializing,
    activeCollection: hasCollection
      ? { id: 'collection-1', name: 'The Graves Collection', owners: ['Ryan', 'Alyssa'] }
      : null,
  } as unknown as ReturnType<typeof useCollection>);
}

/** Renders the page and lets the Brickset link lookup settle. */
async function renderPage(): Promise<void> {
  render(<ImportBricksetPage />);
  await act(async () => {});
}

async function submitCredentials(): Promise<void> {
  await userEvent.type(screen.getByLabelText('Brickset username'), 'ryan');
  await userEvent.type(screen.getByLabelText('Brickset password'), 'hunter2');
  await userEvent.click(screen.getByRole('button', { name: 'Load my sets' }));
}

describe('ImportBricksetPage', () => {
  beforeEach(() => {
    mockFetchOwnedSets.mockReset();
  });

  it('shows a loading status while collections load', async () => {
    mockCollection({ isInitializing: true });
    await renderPage();

    expect(screen.getByRole('status')).toHaveTextContent('Loading…');
  });

  it('offers a way home when there is no collection', async () => {
    mockCollection({ hasCollection: false });
    await renderPage();

    expect(screen.getByText('No collection selected')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Go to Home' })).toHaveAttribute('href', '/home');
  });

  it('locks "Remember this account" while the sets are being fetched', async () => {
    mockCollection({});
    mockFetchOwnedSets.mockReturnValue(new Promise<BricksetCollectionResponse>(() => {}));
    await renderPage();

    const remember = screen.getByRole('checkbox', { name: /remember this account/i });
    expect(remember).toBeEnabled();
    expect(remember).toBeChecked();

    await submitCredentials();

    expect(remember).toBeDisabled();
  });

  it('lets a property be chosen per set once it is unchecked from "Same for every set"', async () => {
    mockCollection({});
    mockFetchOwnedSets.mockResolvedValue({
      username: 'ryan',
      sets: [GALAXY_EXPLORER],
      linked: false,
    } as BricksetCollectionResponse);
    await renderPage();
    await submitCredentials();

    const row = (await screen.findByRole('checkbox', { name: /galaxy explorer/i })).closest('li');
    if (!row) throw new Error('The set row is missing');
    const rowOwner = within(row).getByRole('button', { name: 'Ryan' });
    const rowDate = within(row).getByLabelText('Date received for Galaxy Explorer');
    expect(rowOwner).toBeDisabled();
    expect(rowOwner).toHaveAttribute('aria-pressed', 'true');
    expect(rowDate).toBeDisabled();

    await userEvent.click(screen.getByRole('checkbox', { name: 'Owner' }));
    expect(rowOwner).toBeEnabled();
    expect(rowDate).toBeDisabled();

    await userEvent.click(screen.getByRole('checkbox', { name: 'Date received' }));
    expect(rowDate).toBeEnabled();
  });

  it('toggles a set from anywhere on its summary row', async () => {
    mockCollection({});
    mockFetchOwnedSets.mockResolvedValue({
      username: 'ryan',
      sets: [GALAXY_EXPLORER],
      linked: false,
    } as BricksetCollectionResponse);
    await renderPage();
    await submitCredentials();

    const checkbox = await screen.findByRole('checkbox', { name: /galaxy explorer/i });
    expect(checkbox).toBeChecked();
    expect(screen.getByLabelText('Date received for Galaxy Explorer')).toBeInTheDocument();

    await userEvent.click(screen.getByText('#10497'));

    expect(checkbox).not.toBeChecked();
    expect(screen.queryByLabelText('Date received for Galaxy Explorer')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Import' })).toBeDisabled();
  });

  it("keeps each step's actions in the pinned action bar, and has no bar while importing", async () => {
    mockCollection({});
    mockFetchOwnedSets.mockResolvedValue({
      username: 'ryan',
      sets: [GALAXY_EXPLORER],
      linked: false,
    } as BricksetCollectionResponse);
    mockRunImport.mockReturnValue(new Promise<ImportSummary>(() => {}));
    await renderPage();

    const connectBar = screen.getByRole('contentinfo');
    expect(connectBar).toHaveClass('action-bar', 'glass-regular');
    expect(within(connectBar).getByRole('button', { name: 'Load my sets' })).toBeInTheDocument();

    await submitCredentials();
    const importButton = await screen.findByRole('button', { name: 'Import 1 set' });
    expect(screen.getByRole('contentinfo')).toContainElement(importButton);

    await userEvent.click(importButton);

    expect(
      screen.getByRole('heading', { name: 'Adding sets to The Graves Collection' })
    ).toBeInTheDocument();
    expect(screen.queryByRole('contentinfo')).not.toBeInTheDocument();
  });
});
