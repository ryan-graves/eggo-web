'use client';

import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { useAuth } from './useAuth';
import { subscribeToUserPreferences, setUserPreferences } from '@/lib/supabase';
import { endSweepTail, isSweeping, sweepPageFrom } from '@/lib/pageSweep';
import { dissolveInPlace } from '@/lib/viewTransitions';
import type { ThemePreference } from '@/types';

const THEME_STORAGE_KEY = 'eggo-theme';

function getStoredTheme(): ThemePreference {
  if (typeof window === 'undefined') return 'system';
  const stored = localStorage.getItem(THEME_STORAGE_KEY);
  if (stored === 'light' || stored === 'dark' || stored === 'system') {
    return stored;
  }
  return 'system';
}

/**
 * Puts `theme` on the page. Element transitions are held off for the two
 * frames around the change (`data-theme-switching`, globals.css): left on,
 * every control would slide between the two themes' colors at its own pace,
 * and anything that reads a color meanwhile (the segmented control's lens)
 * gets one that belongs to neither.
 */
function applyTheme(theme: ThemePreference): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.dataset.themeSwitching = '';
  if (theme === 'system') {
    root.removeAttribute('data-theme');
  } else {
    root.setAttribute('data-theme', theme);
  }
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      delete root.dataset.themeSwitching;
    });
  });
}

/** Light or dark, as the page would show `theme` right now. */
function lookOf(theme: ThemePreference): 'light' | 'dark' {
  if (theme !== 'system') return theme;
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function appliedTheme(): ThemePreference {
  const forced = document.documentElement.dataset.theme;
  return forced === 'light' || forced === 'dark' ? forced : 'system';
}

/**
 * Changes the theme on a page that is already showing, without a cut when the
 * page's look changes with it. Chosen on a control (`origin`), the page turns
 * behind a sweep that opens from it (lib/pageSweep). Where that can't play,
 * or there is no control (the change came from another device), the two
 * themes cross-fade (a view transition of kind `theme`, globals.css).
 *
 * @param commit  Applies the change (state and `applyTheme`).
 */
function changeTheme(theme: ThemePreference, commit: () => void, origin?: Element | null): void {
  // No change to see, or a sweep still crossing the screen: a second
  // transition would cut the first off, and the page behind it is live anyway.
  if (lookOf(appliedTheme()) === lookOf(theme) || isSweeping()) {
    commit();
    return;
  }
  const commitNow = (): void => flushSync(commit);
  const turn = (): void => {
    if (origin && sweepPageFrom(origin, commitNow)) return;
    if (!dissolveInPlace(commitNow, 'theme')) commit();
  };
  // The last sweep has turned the page but its wave is still fading at the
  // edges: it is cut short so that this change gets a sweep of its own.
  if (origin && endSweepTail(turn)) return;
  turn();
}

interface UserPreferencesContextValue {
  theme: ThemePreference;
  /** `origin` is the option that was chosen: the page turns from its control. */
  setTheme: (theme: ThemePreference, origin?: Element | null) => void;
  resolvedTheme: 'light' | 'dark';
}

export const UserPreferencesContext = createContext<UserPreferencesContextValue | null>(null);

export function useUserPreferencesProvider(): UserPreferencesContextValue {
  const { user } = useAuth();
  const [theme, setThemeState] = useState<ThemePreference>('system');
  const [resolvedTheme, setResolvedTheme] = useState<'light' | 'dark'>('light');
  // Writes of ours the server hasn't answered. What the server reports
  // meanwhile is an earlier choice coming back: applied, it turned the page to
  // a theme the user had already left, and back again a moment later.
  const pendingWrites = useRef(0);

  // Initialize from localStorage on mount (hydration pattern for SSR)
  useEffect(() => {
    const storedTheme = getStoredTheme();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- Hydrating from localStorage on mount is a valid SSR pattern
    setThemeState(storedTheme);
    applyTheme(storedTheme);
  }, []);

  useEffect(() => {
    if (!user?.id) return;

    const unsubscribe = subscribeToUserPreferences(user.id, (prefs) => {
      if (prefs && pendingWrites.current === 0) {
        if (prefs.theme) {
          const stored = prefs.theme;
          localStorage.setItem(THEME_STORAGE_KEY, stored);
          changeTheme(stored, () => {
            setThemeState(stored);
            applyTheme(stored);
          });
        }
      }
    });

    return unsubscribe;
  }, [user?.id]);

  // Track resolved theme
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const updateResolvedTheme = () => {
      if (theme === 'system') {
        const isDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
        setResolvedTheme(isDark ? 'dark' : 'light');
      } else {
        setResolvedTheme(theme);
      }
    };

    updateResolvedTheme();

    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    mediaQuery.addEventListener('change', updateResolvedTheme);
    return () => mediaQuery.removeEventListener('change', updateResolvedTheme);
  }, [theme]);

  const setTheme = useCallback(
    (newTheme: ThemePreference, origin?: Element | null) => {
      localStorage.setItem(THEME_STORAGE_KEY, newTheme);
      changeTheme(
        newTheme,
        () => {
          setThemeState(newTheme);
          applyTheme(newTheme);
        },
        origin
      );

      if (user?.id) {
        pendingWrites.current++;
        setUserPreferences(user.id, { theme: newTheme })
          .catch(console.error)
          .finally(() => {
            pendingWrites.current--;
          });
      }
    },
    [user]
  );

  return { theme, setTheme, resolvedTheme };
}

export function useUserPreferences(): UserPreferencesContextValue {
  const context = useContext(UserPreferencesContext);
  if (!context) {
    throw new Error('useUserPreferences must be used within a UserPreferencesProvider');
  }
  return context;
}

export function useTheme(): Pick<UserPreferencesContextValue, 'theme' | 'setTheme' | 'resolvedTheme'> {
  const { theme, setTheme, resolvedTheme } = useUserPreferences();
  return { theme, setTheme, resolvedTheme };
}
