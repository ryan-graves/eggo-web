'use client';

import { useRef, useState } from 'react';
import { usePrefersPlainGlass } from '@/hooks/usePrefersPlainGlass';
import { SwitchGlass, type SwitchGlassHandle } from './SwitchGlass';
import { TRAVEL, UNIT } from './switchModel';
import styles from './Switch.module.css';

export interface SwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  /**
   * A change is being saved. The switch stays focusable, holds the position
   * just chosen, and ignores presses until this clears; it then shows
   * `checked` again, so a failed save drops back.
   */
  busy?: boolean;
  disabled?: boolean;
  'aria-label'?: string;
  'aria-labelledby'?: string;
  'aria-describedby'?: string;
}

interface Drag {
  id: number;
  startX: number;
  startPos: number;
  /** Where the drag holds the knob, 0 to 1, once it has moved. */
  pos: number | null;
  trail: { x: number; t: number }[];
}

/** Movement under this many px is a press, not a drag. */
const DRAG_SLOP = 3;
/** Let go while the knob still moves this fast (px per ms, over the last `window` ms) and it goes the way it was flicked. */
const FLICK = { speed: 0.11, window: 80 };
/** A pointer release toggles the switch itself; the click the browser sends after it is ignored for this long. */
const CLICK_ECHO_MS = 400;

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

function localX(event: React.PointerEvent<HTMLButtonElement>): number {
  return event.clientX - event.currentTarget.getBoundingClientRect().left;
}

/**
 * An on/off switch. With the glass renderer (WebGL2, off for users who ask for
 * less transparency or more contrast) the knob swells into a clear lens while
 * it crosses the track and can be dragged or flicked; without it, it is a
 * plain CSS switch. Either way it is a native button with `role="switch"`.
 */
export function Switch({
  checked,
  onChange,
  busy = false,
  disabled = false,
  ...aria
}: SwitchProps): React.JSX.Element {
  const prefersPlain = usePrefersPlainGlass();
  const buttonRef = useRef<HTMLButtonElement>(null);
  // The position the user last chose, shown while that change saves.
  const [chosen, setChosen] = useState(checked);
  const on = busy ? chosen : checked;

  const glass = useRef<SwitchGlassHandle>(null);
  const drag = useRef<Drag | null>(null);
  const pointerToggledAt = useRef(Number.NEGATIVE_INFINITY);

  const choose = (next: boolean): void => {
    if (busy || next === on) return;
    setChosen(next);
    onChange(next);
  };

  const handlePointerDown = (event: React.PointerEvent<HTMLButtonElement>): void => {
    if (disabled || busy || event.button !== 0 || drag.current) return;
    event.currentTarget.setPointerCapture?.(event.pointerId);
    glass.current?.setPressed(true);
    const x = localX(event);
    drag.current = {
      id: event.pointerId,
      startX: x,
      startPos: on ? 1 : 0,
      pos: null,
      trail: [{ x, t: event.timeStamp }],
    };
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLButtonElement>): void => {
    const held = drag.current;
    if (!held || event.pointerId !== held.id) return;
    const x = localX(event);
    held.trail.push({ x, t: event.timeStamp });
    while (held.trail.length > 2 && event.timeStamp - held.trail[0].t > FLICK.window) {
      held.trail.shift();
    }
    const dx = x - held.startX;
    if (held.pos === null && Math.abs(dx) < DRAG_SLOP) return;
    held.pos = clamp01(held.startPos + dx / (TRAVEL * UNIT));
    glass.current?.dragTo(held.pos);
  };

  const handlePointerUp = (event: React.PointerEvent<HTMLButtonElement>): void => {
    const held = drag.current;
    if (!held || event.pointerId !== held.id) return;
    drag.current = null;
    glass.current?.setPressed(false);
    glass.current?.dragTo(null);
    // Taken by the browser (a scroll, a system gesture): nothing is toggled.
    if (event.type === 'pointercancel') return;

    const first = held.trail[0];
    const span = event.timeStamp - first.t;
    const speed = span > 0 && span <= FLICK.window * 2 ? (localX(event) - first.x) / span : 0;
    let next = !on;
    if (held.pos !== null) next = Math.abs(speed) >= FLICK.speed ? speed > 0 : held.pos > 0.5;
    pointerToggledAt.current = event.timeStamp;
    choose(next);
  };

  // Keyboard presses and clicks on a wrapping label arrive here; so does the
  // click that follows a pointer release, which has already been handled.
  const handleClick = (event: React.MouseEvent<HTMLButtonElement>): void => {
    if (!prefersPlain && event.timeStamp - pointerToggledAt.current < CLICK_ECHO_MS) return;
    choose(!on);
  };

  return (
    <button
      {...aria}
      ref={buttonRef}
      type="button"
      role="switch"
      aria-checked={on}
      aria-busy={busy}
      disabled={disabled}
      className={styles.switch}
      onClick={handleClick}
      onPointerDown={prefersPlain ? undefined : handlePointerDown}
      onPointerMove={prefersPlain ? undefined : handlePointerMove}
      onPointerUp={prefersPlain ? undefined : handlePointerUp}
      onPointerCancel={prefersPlain ? undefined : handlePointerUp}
    >
      {!prefersPlain && <SwitchGlass ref={glass} hostRef={buttonRef} on={on} />}
    </button>
  );
}
