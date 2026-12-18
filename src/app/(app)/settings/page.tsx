'use client';

import { useEffect, useRef, useState } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { useTheme } from '@/hooks/useUserPreferences';
import { Header } from '@/components/Header';
import { ProtectedRoute } from '@/components/ProtectedRoute';
import { SegmentedControl, type SegmentedOption } from '@/components/SegmentedControl';
import { ANALYTICS_EXCLUDE_CLASS } from '@/lib/analytics';
import { warmThemeSweep } from '@/lib/themeSweep';
import type { ThemePreference } from '@/types';
import styles from './page.module.css';
import { usePageTitle } from '@/hooks/usePageTitle';

const THEME_OPTIONS: readonly SegmentedOption<ThemePreference>[] = [
  {
    value: 'system',
    label: 'System',
    icon: (
      <>
        <rect x="2" y="4" width="20" height="13" rx="2" />
        <path d="M8 21h8M12 17v4" />
      </>
    ),
  },
  {
    value: 'light',
    label: 'Light',
    icon: (
      <>
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
      </>
    ),
  },
  {
    value: 'dark',
    label: 'Dark',
    icon: <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />,
  },
];

const THEME_DESCRIPTIONS: Record<ThemePreference, string> = {
  system: 'Follows your device settings.',
  light: 'Always light.',
  dark: 'Always dark.',
};

function SettingsContent(): React.JSX.Element {
  const { user, signOut } = useAuth();
  const { theme, setTheme } = useTheme();
  usePageTitle('Settings');

  const [isSigningOut, setIsSigningOut] = useState(false);

  // A choice shows on the control at once, and the theme follows when the
  // control's lens has landed on it: changing the page under a lens in flight
  // talks over it. Cleared once the theme has caught up.
  const [chosenTheme, setChosenTheme] = useState<ThemePreference | null>(null);
  if (chosenTheme !== null && chosenTheme === theme) setChosenTheme(null);
  const shownTheme = chosenTheme ?? theme;

  const handleThemeSettled = (value: ThemePreference, option: HTMLElement | null): void => {
    if (value === chosenTheme) setTheme(value, option);
  };

  // The page turns behind a sweep when the theme changes (lib/themeSweep).
  // Loaded and warmed here, in idle time, so the first change doesn't build
  // its shaders mid-gesture.
  const themeCardRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const control = themeCardRef.current?.querySelector('[role="radiogroup"]');
    if (control) return warmThemeSweep(control);
  }, []);

  const handleSignOut = async (): Promise<void> => {
    setIsSigningOut(true);
    try {
      await signOut();
    } catch {
      // Error is handled in auth context
    } finally {
      setIsSigningOut(false);
    }
  };

  return (
    <div className={styles.page}>
      <Header variant="detail" title="Settings" />

      <main className={styles.main}>
        <section className={styles.section}>
          <h2 className={styles.sectionTitle}>Account</h2>
          <div className={styles.card}>
            <div className={`${styles.accountInfo} ${ANALYTICS_EXCLUDE_CLASS}`}>
              {user?.user_metadata?.avatar_url && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={user.user_metadata?.avatar_url} alt="" className={styles.avatar} />
              )}
              <div className={styles.accountDetails}>
                <p className={styles.accountName}>{user?.user_metadata?.full_name || 'User'}</p>
                <p className={styles.accountEmail}>{user?.email}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleSignOut}
              disabled={isSigningOut}
              className={`btn-default btn-secondary ${styles.signOutButton}`}
            >
              {isSigningOut ? 'Signing out…' : 'Sign Out'}
            </button>
          </div>
        </section>

        <section className={styles.section}>
          <h2 className={styles.sectionTitle}>Color Mode</h2>
          <div ref={themeCardRef} className={`${styles.card} ${styles.themeCard}`}>
            <SegmentedControl
              label="Color Mode"
              value={shownTheme}
              options={THEME_OPTIONS}
              onChange={setChosenTheme}
              onSettle={handleThemeSettled}
              equalWidth
            />
            <p className={styles.themeDescription}>{THEME_DESCRIPTIONS[shownTheme]}</p>
          </div>
        </section>

        <section className={styles.section}>
          <h2 className={styles.sectionTitle}>About</h2>
          <div className={styles.card}>
            <p className={styles.aboutText}>
              <strong>Eggo</strong> - Lego Collection Manager
            </p>
            <p className={styles.versionText}>
              Version {process.env.NEXT_PUBLIC_APP_VERSION ?? '—'}
            </p>
          </div>
        </section>
      </main>
    </div>
  );
}

export default function SettingsPage(): React.JSX.Element {
  return (
    <ProtectedRoute>
      <SettingsContent />
    </ProtectedRoute>
  );
}
