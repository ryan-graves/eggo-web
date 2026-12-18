'use client';

import dynamic from 'next/dynamic';
import { useEffect, useRef } from 'react';
import { usePrefersPlainGlass } from '@/hooks/usePrefersPlainGlass';

// The engine is WebGL2 and client-only, so it loads after the page is
// interactive. Until then, and wherever it can't run, the button keeps the
// look `.btn-primary` gives it.
const GlassLayer = dynamic(
  () => import('@/components/liquid-glass/glass-layer').then((module) => module.GlassLayer),
  { ssr: false }
);

const DISABLED = ':disabled, [aria-disabled="true"]';

/**
 * Makes a primary button's body tinted glass: painted in the button's fill,
 * with a lit rim and a drop shadow, swelling under the pointer and lighting up
 * where it is pressed. Render it as the first child of a `.btn-primary`:
 *
 *   <button className="btn-default btn-primary">
 *     <ButtonGlass />
 *     Save
 *   </button>
 *
 * The glass sits behind the label on an element of its own (`.btn-glass`,
 * `button.css`) because the engine scales whatever hosts it, and a label
 * scaled frame by frame is re-snapped to the pixel grid each time: it jitters.
 * This way the body swells and the label stays still.
 */
export function ButtonGlass(): React.JSX.Element | null {
  const prefersPlain = usePrefersPlainGlass();
  const hostRef = useRef<HTMLSpanElement>(null);

  // The engine asks its host whether it is disabled. The host is the span, so
  // it mirrors the button it sits in.
  useEffect(() => {
    const host = hostRef.current;
    const button = host?.parentElement;
    if (!host || !button) return;
    const mirror = (): void => {
      host.setAttribute('aria-disabled', String(button.matches(DISABLED)));
    };
    mirror();
    const observer = new MutationObserver(mirror);
    observer.observe(button, { attributes: true, attributeFilter: ['disabled', 'aria-disabled'] });
    return () => observer.disconnect();
  }, [prefersPlain]);

  if (prefersPlain) return null;

  return (
    <span ref={hostRef} className="btn-glass" data-glass-host="" aria-hidden="true">
      <GlassLayer material="tinted" trigger=".btn-primary" />
    </span>
  );
}
