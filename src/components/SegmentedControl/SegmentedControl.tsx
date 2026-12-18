'use client';

import { useEffect, useRef } from 'react';
import dynamic from 'next/dynamic';
import { useAppliedTheme } from '@/hooks/useAppliedTheme';
import { usePrefersPlainGlass } from '@/hooks/usePrefersPlainGlass';
import styles from './SegmentedControl.module.css';

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
  /** Contents of a 24×24 stroked SVG, drawn before the label. */
  icon?: React.JSX.Element;
}

interface SegmentedControlProps<T extends string> {
  /** Accessible name of the group. */
  label: string;
  value: T;
  options: readonly SegmentedOption<T>[];
  onChange: (value: T) => void;
  /**
   * Called once a new selection has landed: when the travelling lens arrives
   * on it, or within a few frames where no lens travels. For a change that
   * should follow the control's own motion instead of talking over it. Gets
   * the selected option's element too.
   */
  onSettle?: (value: T, option: HTMLElement | null) => void;
  /** `small` is the 32px control used inside rows; `default` matches the buttons. */
  size?: 'default' | 'small';
  /** Give every segment the same width and fill the space available. */
  equalWidth?: boolean;
  className?: string;
}

// The lens is drawn by the vendored Liquid Glass engine (WebGL2). It loads
// after hydration in its own chunk; until then, and wherever WebGL2 is
// missing, the selected pill simply moves, which is the control's base look.
const GlassLens = dynamic(
  () => import('@/components/liquid-glass/glass-lens').then((module) => module.GlassLens),
  { ssr: false }
);

/** Frames a lens is given to appear after a change before the selection counts as landed. */
const LENS_START_FRAMES = 4;

/** A lens that hasn't landed by now (ms) is not waited for. */
const SETTLE_TIMEOUT_MS = 700;

/**
 * A single-choice segmented control (a radio group). While the selection
 * changes, the selected pill travels as a glass lens; at rest it is a flat pill.
 */
export function SegmentedControl<T extends string>({
  label,
  value,
  options,
  onChange,
  onSettle,
  size = 'default',
  equalWidth = false,
  className,
}: SegmentedControlProps<T>): React.JSX.Element {
  const prefersPlain = usePrefersPlainGlass();
  // The lens keeps the colors it read when it last came to rest. A theme
  // change under it would leave it drawing the old theme's pill and label
  // until it next stopped, so it starts over with the theme.
  const appliedTheme = useAppliedTheme();
  const rootRef = useRef<HTMLDivElement>(null);
  const onSettleRef = useRef(onSettle);
  const settledValueRef = useRef(value);

  useEffect(() => {
    onSettleRef.current = onSettle;
  }, [onSettle]);

  // The lens marks the track `data-glass-traveling` from its first frame until
  // it is on the new option. No mark within a few frames means no lens (plain
  // glass, reduced motion, no WebGL2, or one dragged there and let go).
  useEffect(() => {
    const root = rootRef.current;
    if (!root || settledValueRef.current === value) return;

    let frame = 0;
    let frames = 0;
    let sawLens = false;
    const finish = (): void => {
      cancelAnimationFrame(frame);
      window.clearTimeout(timer);
      settledValueRef.current = value;
      const option = Array.from(root.querySelectorAll<HTMLElement>('[role="radio"]')).find(
        (element) => element.dataset.value === value
      );
      onSettleRef.current?.(value, option ?? null);
    };
    const check = (): void => {
      if ('glassTraveling' in root.dataset) {
        sawLens = true;
      } else if (sawLens || frames >= LENS_START_FRAMES) {
        finish();
        return;
      }
      frames += 1;
      frame = requestAnimationFrame(check);
    };
    const timer = window.setTimeout(finish, SETTLE_TIMEOUT_MS);
    frame = requestAnimationFrame(check);

    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(timer);
    };
  }, [value]);

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>): void => {
    const step =
      event.key === 'ArrowRight' || event.key === 'ArrowDown'
        ? 1
        : event.key === 'ArrowLeft' || event.key === 'ArrowUp'
          ? -1
          : 0;
    if (step === 0) return;
    event.preventDefault();

    const index = options.findIndex((option) => option.value === value);
    const next = options[(index + step + options.length) % options.length];
    onChange(next.value);
    Array.from(event.currentTarget.querySelectorAll<HTMLElement>('[role="radio"]'))
      .find((element) => element.dataset.value === next.value)
      ?.focus();
  };

  const classNames = [
    styles.control,
    size === 'small' && styles.small,
    equalWidth && styles.equalWidth,
    className,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div
      ref={rootRef}
      role="radiogroup"
      aria-label={label}
      data-glass-host=""
      className={classNames}
      onKeyDown={handleKeyDown}
    >
      <GlassLens
        key={appliedTheme}
        value={value}
        orientation="horizontal"
        disabled={prefersPlain}
      />
      {options.map((option) => {
        const isSelected = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={isSelected}
            tabIndex={isSelected ? 0 : -1}
            data-value={option.value}
            onClick={() => onChange(option.value)}
            className={styles.option}
          >
            {isSelected && (
              <span aria-hidden="true" data-glass-highlight="" className={styles.pill} />
            )}
            <span className={styles.label}>
              {option.icon && (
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
              )}
              {option.label}
            </span>
          </button>
        );
      })}
    </div>
  );
}
