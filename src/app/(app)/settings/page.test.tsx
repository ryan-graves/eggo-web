import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import SettingsPage from './page';

const mockSetTheme = jest.fn();

jest.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({
    user: { id: 'user-1', email: 'ryan@example.com', user_metadata: { full_name: 'Ryan' } },
    signOut: jest.fn(),
  }),
}));

jest.mock('@/hooks/useUserPreferences', () => ({
  useTheme: () => ({ theme: 'system', setTheme: mockSetTheme }),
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
    expect(within(group).getByRole('radio', { name: /system/i })).toBeChecked();
  });

  it('applies the picked mode', async () => {
    render(<SettingsPage />);

    await userEvent.click(screen.getByRole('radio', { name: /always use dark mode/i }));

    expect(mockSetTheme).toHaveBeenCalledWith('dark');
  });
});
