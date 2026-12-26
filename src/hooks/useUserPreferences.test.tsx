import { act, renderHook } from '@testing-library/react';
import { useUserPreferencesProvider } from './useUserPreferences';
import type { UserPreferences } from '@/types';

let reportFromServer: (prefs: UserPreferences | null) => void = () => undefined;
let answerWrite: () => void = () => undefined;
const mockSetUserPreferences = jest.fn();

jest.mock('./useAuth', () => ({
  useAuth: () => ({ user: { id: 'user-1' } }),
}));

jest.mock('@/lib/supabase', () => ({
  subscribeToUserPreferences: (
    _userId: string,
    callback: (prefs: UserPreferences | null) => void
  ) => {
    reportFromServer = callback;
    return () => undefined;
  },
  setUserPreferences: (...args: unknown[]) => mockSetUserPreferences(...args),
}));

const mockEndSweepTail = jest.fn();
const mockSweepPageFrom = jest.fn();

jest.mock('@/lib/pageSweep', () => ({
  isSweeping: () => false,
  endSweepTail: (...args: unknown[]) => mockEndSweepTail(...args),
  sweepPageFrom: (...args: unknown[]) => mockSweepPageFrom(...args),
}));

jest.mock('@/lib/viewTransitions', () => ({
  dissolveInPlace: () => false,
}));

describe('useUserPreferencesProvider', () => {
  beforeEach(() => {
    mockEndSweepTail.mockReset().mockReturnValue(false);
    mockSweepPageFrom.mockReset().mockReturnValue(false);
    localStorage.clear();
    document.documentElement.removeAttribute('data-theme');
    window.matchMedia = jest.fn().mockReturnValue({
      matches: false,
      addEventListener: jest.fn(),
      removeEventListener: jest.fn(),
    });
    mockSetUserPreferences.mockImplementation(
      () => new Promise<void>((resolve) => (answerWrite = resolve))
    );
  });

  it('sweeps from the control a theme was chosen on', () => {
    mockSweepPageFrom.mockImplementation((_origin: Element, change: () => void) => {
      change();
      return true;
    });
    const control = document.createElement('button');
    const { result } = renderHook(() => useUserPreferencesProvider());

    act(() => result.current.setTheme('dark', control));

    expect(mockSweepPageFrom).toHaveBeenCalledWith(control, expect.any(Function));
    expect(document.documentElement.dataset.theme).toBe('dark');
  });

  it('ends the last sweep before it sweeps again, so a quick second change gets one too', () => {
    let afterTail: () => void = () => undefined;
    mockEndSweepTail.mockImplementation((then: () => void) => {
      afterTail = then;
      return true;
    });
    mockSweepPageFrom.mockImplementation((_origin: Element, change: () => void) => {
      change();
      return true;
    });
    const control = document.createElement('button');
    const { result } = renderHook(() => useUserPreferencesProvider());

    act(() => result.current.setTheme('dark', control));
    // Nothing turns until the wave that was still fading has been let go.
    expect(mockSweepPageFrom).not.toHaveBeenCalled();

    act(() => afterTail());
    expect(mockSweepPageFrom).toHaveBeenCalledWith(control, expect.any(Function));
    expect(document.documentElement.dataset.theme).toBe('dark');
  });

  it('leaves a sweep alone for a change that has no control behind it', () => {
    const { result } = renderHook(() => useUserPreferencesProvider());

    act(() => reportFromServer({ theme: 'dark' } as UserPreferences));

    expect(mockEndSweepTail).not.toHaveBeenCalled();
    expect(result.current.theme).toBe('dark');
  });

  it('applies a theme chosen on another device', () => {
    const { result } = renderHook(() => useUserPreferencesProvider());

    act(() => reportFromServer({ theme: 'dark' } as UserPreferences));

    expect(result.current.theme).toBe('dark');
    expect(document.documentElement.dataset.theme).toBe('dark');
  });

  it('ignores what the server reports while a choice made here is still being saved', async () => {
    const { result } = renderHook(() => useUserPreferencesProvider());

    act(() => result.current.setTheme('dark'));
    // The echo of an earlier choice, arriving before this one has been saved.
    act(() => reportFromServer({ theme: 'light' } as UserPreferences));

    expect(result.current.theme).toBe('dark');
    expect(localStorage.getItem('eggo-theme')).toBe('dark');

    await act(async () => {
      answerWrite();
      await Promise.resolve();
      await Promise.resolve();
    });
    act(() => reportFromServer({ theme: 'light' } as UserPreferences));

    expect(result.current.theme).toBe('light');
  });
});
