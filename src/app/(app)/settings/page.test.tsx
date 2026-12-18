import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import SettingsPage from './page';

const mockSetTheme = jest.fn();
const mockSignOut = jest.fn();

jest.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({
    user: { id: 'user-1', email: 'ryan@example.com', user_metadata: { full_name: 'Ryan' } },
    signOut: mockSignOut,
  }),
}));

jest.mock('@/hooks/useUserPreferences', () => ({
  useTheme: () => ({ theme: 'system', setTheme: mockSetTheme }),
}));

// The sweep is WebGL over a view transition; here the page only has to ask for it.
jest.mock('@/lib/themeSweep', () => ({
  warmThemeSweep: () => () => undefined,
}));

jest.mock('@/components/Header', () => ({
  Header: ({ title }: { title: string }) => <h1>{title}</h1>,
}));

jest.mock('@/components/ProtectedRoute', () => ({
  ProtectedRoute: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

describe('SettingsPage color mode', () => {
  it('groups the three choices under the Color Mode heading', () => {
    render(<SettingsPage />);

    const group = screen.getByRole('radiogroup', { name: 'Color Mode' });
    const radios = within(group).getAllByRole('radio');
    expect(radios).toHaveLength(3);
    expect(within(group).getByRole('radio', { name: 'System' })).toBeChecked();
    expect(screen.getByText('Follows your device settings.')).toBeInTheDocument();
  });

  it('applies the picked mode', async () => {
    render(<SettingsPage />);

    await userEvent.click(screen.getByRole('radio', { name: 'Dark' }));

    // The control shows the choice at once; the theme follows when it has landed.
    expect(screen.getByRole('radio', { name: 'Dark' })).toBeChecked();
    expect(screen.getByText('Always dark.')).toBeInTheDocument();
    await waitFor(() =>
      expect(mockSetTheme).toHaveBeenCalledWith('dark', screen.getByRole('radio', { name: 'Dark' }))
    );
  });
});

describe('SettingsPage sign out', () => {
  it('shows a pending label and ignores further presses while signing out', async () => {
    let finish: () => void = () => {};
    mockSignOut.mockReturnValue(
      new Promise<void>((resolve) => {
        finish = resolve;
      })
    );
    render(<SettingsPage />);

    await userEvent.click(screen.getByRole('button', { name: 'Sign Out' }));

    const pending = screen.getByRole('button', { name: 'Signing out…' });
    expect(pending).toBeDisabled();
    expect(mockSignOut).toHaveBeenCalledTimes(1);

    finish();
    await waitFor(() => expect(screen.getByRole('button', { name: 'Sign Out' })).toBeEnabled());
  });
});
