import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import CollectionSettingsPage from './page';
import { useCollection } from '@/hooks/useCollection';
import { enablePublicSharing, updatePublicViewSettings } from '@/lib/supabase';

jest.mock('next/navigation', () => ({
  useRouter: () => ({ push: jest.fn(), prefetch: jest.fn(), back: jest.fn() }),
}));

jest.mock('sonner', () => ({
  toast: Object.assign(jest.fn(), { success: jest.fn(), error: jest.fn() }),
}));

jest.mock('@/components/Header', () => ({
  Header: ({ title }: { title: string }) => <h1>{title}</h1>,
}));

jest.mock('@/hooks/useCollection', () => ({ useCollection: jest.fn() }));

jest.mock('@/lib/supabase', () => ({
  updateCollection: jest.fn(),
  deleteCollection: jest.fn(),
  enablePublicSharing: jest.fn(),
  disablePublicSharing: jest.fn(),
  updatePublicViewSettings: jest.fn(),
}));

jest.mock('@/lib/import', () => ({
  formatBricksetSyncDate: jest.fn(),
  getBricksetLinkStatus: jest.fn().mockResolvedValue({ available: false, linked: false }),
  unlinkBrickset: jest.fn(),
}));

const mockUseCollection = useCollection as jest.MockedFunction<typeof useCollection>;
const mockEnableSharing = enablePublicSharing as jest.MockedFunction<typeof enablePublicSharing>;
const mockUpdateViewSettings = updatePublicViewSettings as jest.MockedFunction<
  typeof updatePublicViewSettings
>;

function mockCollection(state: { isInitializing?: boolean; hasCollection?: boolean }): void {
  const { isInitializing = false, hasCollection = true } = state;
  mockUseCollection.mockReturnValue({
    isInitializing,
    activeCollection: hasCollection
      ? { id: 'collection-1', name: 'The Graves Collection', owners: ['Ryan'], isPublic: false }
      : null,
  } as unknown as ReturnType<typeof useCollection>);
}

/** Renders the page and lets the Brickset link lookup settle. */
async function renderPage(): Promise<void> {
  render(<CollectionSettingsPage />);
  await act(async () => {});
}

describe('CollectionSettingsPage', () => {
  beforeEach(() => {
    jest.clearAllMocks();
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

  it('turns sharing on once, staying busy and ignoring presses until it saves', async () => {
    mockCollection({});
    let finishEnabling: (token: string) => void = () => {};
    mockEnableSharing.mockReturnValue(
      new Promise<string>((resolve) => {
        finishEnabling = resolve;
      })
    );
    await renderPage();

    const sharing = screen.getByRole('switch', { name: 'Enable public sharing' });
    expect(sharing).toHaveAccessibleDescription('The Graves Collection');
    expect(sharing).toHaveAttribute('aria-checked', 'false');
    expect(sharing).toHaveAttribute('aria-busy', 'false');

    await userEvent.click(sharing);
    expect(sharing).toHaveAttribute('aria-busy', 'true');
    expect(sharing).toBeEnabled();

    await userEvent.click(sharing);
    expect(mockEnableSharing).toHaveBeenCalledTimes(1);

    await act(async () => finishEnabling('token123'));

    expect(sharing).toHaveAttribute('aria-checked', 'true');
    expect(sharing).toHaveAttribute('aria-busy', 'false');
    expect(screen.getByRole('textbox', { name: 'Share link' })).toHaveValue(
      'http://localhost/share/token123'
    );
  });

  it('saves a visibility choice from its checkbox', async () => {
    mockCollection({});
    mockEnableSharing.mockResolvedValue('token123');
    mockUpdateViewSettings.mockResolvedValue(undefined);
    await renderPage();

    await userEvent.click(screen.getByRole('switch', { name: 'Enable public sharing' }));
    const notes = await screen.findByRole('checkbox', { name: 'Notes' });
    expect(notes).toBeChecked();

    await userEvent.click(notes);

    expect(notes).not.toBeChecked();
    await waitFor(() =>
      expect(mockUpdateViewSettings).toHaveBeenCalledWith(
        'collection-1',
        expect.objectContaining({ showNotes: false, showOwner: true })
      )
    );
  });
});
