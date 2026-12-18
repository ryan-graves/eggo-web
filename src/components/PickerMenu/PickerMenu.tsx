'use client';

import { useEffect, useId, useRef, useState } from 'react';
import styles from './PickerMenu.module.css';

export interface PickerMenuOption<T extends string> {
  value: T;
  label: string;
}

interface PickerMenuProps<T extends string> {
  /** Accessible name for the control, e.g. "Theme". */
  label: string;
  options: PickerMenuOption<T>[];
  value: T;
  onChange: (value: T) => void;
  /** Short visible caption ahead of the value, e.g. "Sort". */
  prefix?: string;
  /** Inverts the capsule to show that this picker is narrowing the list. */
  active?: boolean;
  /** Which edge of the capsule the menu lines up with. */
  align?: 'start' | 'end';
}

/** How long a pause ends a run of typed characters. */
const TYPEAHEAD_RESET_MS = 600;

/**
 * A capsule that opens a glass menu of options: a select replacement for
 * floating chrome (the All Sets filter bar), where the browser's own list
 * would break the material.
 *
 * Follows the select-only combobox pattern. Focus stays on the capsule and
 * the highlighted option is reported with `aria-activedescendant`, so the
 * keyboard works like a native select: arrows, Home/End, Enter or Space to
 * pick, Escape to dismiss, Tab to pick and move on, and typing to jump to a
 * matching option.
 */
export function PickerMenu<T extends string>({
  label,
  options,
  value,
  onChange,
  prefix,
  active = false,
  align = 'start',
}: PickerMenuProps<T>): React.JSX.Element {
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const typeaheadRef = useRef({ text: '', at: 0 });
  // Whether the menu was open when the current press on the capsule began.
  const openAtPressRef = useRef<boolean | null>(null);
  const id = useId();

  const selectedIndex = Math.max(
    options.findIndex((option) => option.value === value),
    0
  );
  const selected = options[selectedIndex];
  const optionId = (index: number): string => `${id}-option-${index}`;

  const open = (index: number = selectedIndex): void => {
    setActiveIndex(index);
    setIsOpen(true);
  };

  const choose = (index: number): void => {
    setIsOpen(false);
    const option = options[index];
    if (option && option.value !== value) onChange(option.value);
  };

  // Close on a press anywhere else. Blur alone isn't enough: Safari doesn't
  // focus a button on click, and iOS doesn't blur one on an outside tap.
  useEffect(() => {
    if (!isOpen) return undefined;
    const onPointerDown = (e: PointerEvent): void => {
      if (!rootRef.current?.contains(e.target as Node)) setIsOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [isOpen]);

  // Keep the highlighted option inside the menu's own scroll box. Done by
  // hand because `scrollIntoView` would also scroll the page.
  useEffect(() => {
    if (!isOpen) return;
    const list = listRef.current;
    const item = list?.children[activeIndex] as HTMLElement | undefined;
    if (!list || !item) return;
    const itemBottom = item.offsetTop + item.offsetHeight;
    if (item.offsetTop < list.scrollTop) {
      list.scrollTop = item.offsetTop;
    } else if (itemBottom > list.scrollTop + list.clientHeight) {
      list.scrollTop = itemBottom - list.clientHeight;
    }
  }, [isOpen, activeIndex]);

  /** Finds the next option whose label starts with what has been typed. */
  const typeahead = (char: string): void => {
    const state = typeaheadRef.current;
    const now = Date.now();
    const isNewRun = now - state.at > TYPEAHEAD_RESET_MS;
    state.text = isNewRun ? char : state.text + char;
    state.at = now;

    const current = isOpen ? activeIndex : selectedIndex;
    // A fresh letter moves on from the current option, so repeating a letter
    // cycles through its matches; a longer run can stay where it is.
    const start = isNewRun ? current + 1 : current;
    const needle = state.text.toLowerCase();
    for (let step = 0; step < options.length; step += 1) {
      const index = (start + step) % options.length;
      if (options[index].label.toLowerCase().startsWith(needle)) {
        open(index);
        return;
      }
    }
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>): void => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const last = options.length - 1;
    const isTyping =
      typeaheadRef.current.text !== '' &&
      Date.now() - typeaheadRef.current.at <= TYPEAHEAD_RESET_MS;

    switch (e.key) {
      case 'ArrowDown':
      case 'ArrowUp': {
        e.preventDefault();
        if (!isOpen) {
          open();
          return;
        }
        const step = e.key === 'ArrowDown' ? 1 : -1;
        setActiveIndex((index) => Math.min(Math.max(index + step, 0), last));
        return;
      }
      case 'Home':
      case 'End':
        if (!isOpen) return;
        e.preventDefault();
        setActiveIndex(e.key === 'Home' ? 0 : last);
        return;
      case 'Enter':
        e.preventDefault();
        if (isOpen) choose(activeIndex);
        else open();
        return;
      case ' ':
        e.preventDefault();
        // Mid-word, a space belongs to the search ("Star Wars").
        if (isTyping) typeahead(' ');
        else if (isOpen) choose(activeIndex);
        else open();
        return;
      case 'Escape':
        if (!isOpen) return;
        e.preventDefault();
        setIsOpen(false);
        return;
      case 'Tab':
        if (isOpen) choose(activeIndex);
        return;
      default:
        if (e.key.length === 1) {
          e.preventDefault();
          typeahead(e.key);
        }
    }
  };

  return (
    <div ref={rootRef} className={styles.root}>
      <button
        ref={buttonRef}
        type="button"
        role="combobox"
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-controls={`${id}-list`}
        aria-activedescendant={isOpen ? optionId(activeIndex) : undefined}
        data-active={active || undefined}
        className={styles.trigger}
        // Safari and Firefox on macOS take focus off a button as it is pressed.
        // That blur closes the menu before the click arrives, so a click that
        // only looked at `isOpen` would reopen it. Note the state when the
        // press starts, keep focus where it is, and toggle from that.
        onPointerDown={() => {
          openAtPressRef.current = isOpen;
        }}
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => {
          const wasOpen = openAtPressRef.current ?? isOpen;
          openAtPressRef.current = null;
          // The keyboard handlers need focus, which a press no longer gives.
          buttonRef.current?.focus();
          if (wasOpen) setIsOpen(false);
          else open();
        }}
        onKeyDown={onKeyDown}
        onBlur={() => setIsOpen(false)}
      >
        {prefix && <span className={styles.prefix}>{prefix}</span>}
        <span className={styles.value}>{selected?.label}</span>
        <span className={styles.chevron} aria-hidden="true" />
      </button>

      {/* Always rendered so `aria-controls` has a target; hidden while closed. */}
      <ul
        ref={listRef}
        id={`${id}-list`}
        role="listbox"
        aria-label={label}
        hidden={!isOpen}
        data-align={align}
        className={`${styles.menu} menu-panel glass-thick`}
        // Keep focus on the capsule when the menu (or its scrollbar) is pressed.
        onMouseDown={(e) => e.preventDefault()}
      >
        {options.map((option, index) => (
          <li
            key={option.value}
            id={optionId(index)}
            role="option"
            aria-selected={index === selectedIndex}
            data-highlighted={index === activeIndex || undefined}
            className="menu-item"
            onClick={() => choose(index)}
            // `mousemove`, not `mouseenter`: scrolling the list under a still
            // pointer shouldn't drag the highlight along with it.
            onMouseMove={() => {
              if (index !== activeIndex) setActiveIndex(index);
            }}
          >
            <span className="menu-item-label">{option.label}</span>
            {index === selectedIndex && <span className="menu-check" aria-hidden="true" />}
          </li>
        ))}
      </ul>
    </div>
  );
}
