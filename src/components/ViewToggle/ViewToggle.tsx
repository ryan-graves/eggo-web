'use client';

import { useSyncExternalStore } from 'react';
import dynamic from 'next/dynamic';
import styles from './ViewToggle.module.css';

export type BrowseView = 'home' | 'all';

interface ViewToggleProps {
  value: BrowseView;
  onChange: (view: BrowseView) => void;
}

interface ViewOption {
  value: BrowseView;
  label: string;
  icon: React.JSX.Element;
}

const OPTIONS: readonly ViewOption[] = [
  {
    value: 'home',
    label: 'Home',
    icon: (
      <>
        <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
        <polyline points="9 22 9 12 15 12 15 22" />
      </>
    ),
  },
  {
    value: 'all',
    label: 'All Sets',
    icon: (
      <>
        <rect x="3" y="3" width="7" height="7" />
        <rect x="14" y="3" width="7" height="7" />
        <rect x="14" y="14" width="7" height="7" />
        <rect x="3" y="14" width="7" height="7" />
      </>
    ),
  },
];

/** Users who ask the OS for less transparency or more contrast get the plain toggle. */
const PLAIN_QUERY = '(prefers-reduced-transparency: reduce), (prefers-contrast: more)';

function subscribeToPlainPreference(onChange: () => void): () => void {
  const query = window.matchMedia(PLAIN_QUERY);
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
}

// The lens is drawn by the vendored Liquid Glass engine (WebGL2). It loads
// after hydration in its own chunk; until then, and wherever WebGL2 is
// missing, the selected pill simply moves, which is the toggle's base look.
const GlassLens = dynamic(
  () => import('@/components/liquid-glass/glass-lens').then((module) => module.GlassLens),
  { ssr: false }
);

/**
 * The Home / All Sets segmented control. While the selection changes, the
 * selected pill travels as a glass lens; at rest it is a flat pill.
 */
export function ViewToggle({ value, onChange }: ViewToggleProps): React.JSX.Element {
  const prefersPlain = useSyncExternalStore(
    subscribeToPlainPreference,
    () => window.matchMedia(PLAIN_QUERY).matches,
    () => false
  );

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>): void => {
    const step =
      event.key === 'ArrowRight' || event.key === 'ArrowDown'
        ? 1
        : event.key === 'ArrowLeft' || event.key === 'ArrowUp'
          ? -1
          : 0;
    if (step === 0) return;
    event.preventDefault();

    const index = OPTIONS.findIndex((option) => option.value === value);
    const next = OPTIONS[(index + step + OPTIONS.length) % OPTIONS.length];
    onChange(next.value);
    event.currentTarget.querySelector<HTMLElement>(`[data-view="${next.value}"]`)?.focus();
  };

  // GlassLens also opens glass under a held press and lets the lens be
  // dragged. Its hold threshold is about as long as a mouse click, so the same
  // click played one of three animations depending on its length. It ends a
  // press on the window's `pointerup`; sending one as the press starts (React
  // runs this after the lens's own listener on the track) leaves the lens one
  // behaviour: it travels when the selection changes.
  const endLensPress = (event: React.PointerEvent<HTMLDivElement>): void => {
    window.dispatchEvent(new PointerEvent('pointerup', { pointerId: event.pointerId }));
  };

  return (
    <div
      role="radiogroup"
      aria-label="View"
      data-glass-host=""
      className={styles.toggle}
      onKeyDown={handleKeyDown}
      onPointerDown={endLensPress}
    >
      <GlassLens value={value} orientation="horizontal" disabled={prefersPlain} />
      {OPTIONS.map((option) => {
        const isSelected = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={isSelected}
            tabIndex={isSelected ? 0 : -1}
            data-view={option.value}
            onClick={() => onChange(option.value)}
            className={styles.option}
          >
            {isSelected && (
              <span aria-hidden="true" data-glass-highlight="" className={styles.pill} />
            )}
            <span className={styles.label}>
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                {option.icon}
              </svg>
              {option.label}
            </span>
          </button>
        );
      })}
    </div>
  );
}
