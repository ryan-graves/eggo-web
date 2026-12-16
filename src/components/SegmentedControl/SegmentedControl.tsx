'use client';

import dynamic from 'next/dynamic';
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

/**
 * A single-choice segmented control (a radio group). While the selection
 * changes, the selected pill travels as a glass lens; at rest it is a flat pill.
 */
export function SegmentedControl<T extends string>({
  label,
  value,
  options,
  onChange,
  size = 'default',
  equalWidth = false,
  className,
}: SegmentedControlProps<T>): React.JSX.Element {
  const prefersPlain = usePrefersPlainGlass();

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
      role="radiogroup"
      aria-label={label}
      data-glass-host=""
      className={classNames}
      onKeyDown={handleKeyDown}
    >
      <GlassLens value={value} orientation="horizontal" disabled={prefersPlain} />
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
