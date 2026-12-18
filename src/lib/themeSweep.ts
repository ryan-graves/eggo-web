/**
 * The turn of the page when the color mode changes: Liquid Glass UI's Sweep
 * (`sweepPage`, vendored in components/liquid-glass). The page is drawn in a
 * little towards the control that was used, a ring of color opens from under
 * it across the screen, bending and blurring the page as it passes, and the
 * other theme is there behind it.
 *
 * It is WebGL2 over a view transition and a chunk of its own, so it is loaded
 * by the one page that changes the theme (`loadThemeSweep`) and never waited
 * for: until it is in, and wherever it can't play (reduced motion, no WebGL2,
 * no view transitions, plain-glass preferences), `sweepTheme` returns false
 * and the caller changes the theme its own way.
 */
import { PLAIN_GLASS_QUERY } from '@/hooks/usePrefersPlainGlass';

type SweepModule = typeof import('@/components/liquid-glass/glass-sweep');

/** Whether a sweep could play here at all: it is not loaded for someone who would never see it. */
function canSweep(): boolean {
  return (
    typeof document.startViewTransition === 'function' &&
    !window.matchMedia('(prefers-reduced-motion: reduce)').matches &&
    !window.matchMedia(PLAIN_GLASS_QUERY).matches
  );
}

let sweep: SweepModule | null = null;
let loading: Promise<SweepModule | null> | null = null;

/** Fetches the sweep ahead of the first theme change. Resolves to it, or null if it didn't load. */
export function loadThemeSweep(): Promise<SweepModule | null> {
  loading ??= import('@/components/liquid-glass/glass-sweep').then(
    (loaded) => {
      sweep = loaded;
      return loaded;
    },
    () => {
      // Offline or a stale deploy: the theme still changes, without the sweep.
      loading = null;
      return null;
    }
  );
  return loading;
}

/**
 * Builds what the first sweep would otherwise build mid-gesture (its WebGL
 * programs and a first picture of the page), in idle time.
 *
 * @param control  The control the ring will open from.
 * @returns what stops it.
 */
export function warmThemeSweep(control: Element): () => void {
  if (!canSweep()) return () => undefined;
  let stop: (() => void) | null = null;
  let cancelled = false;
  void loadThemeSweep().then((loaded) => {
    if (loaded && !cancelled) stop = loaded.warmSweep(control, 'center');
  });
  return () => {
    cancelled = true;
    stop?.();
  };
}

/** Whether a sweep is on the screen right now (the mark the sweep itself puts on <html>). */
export function isSweeping(): boolean {
  return document.documentElement.hasAttribute('data-sweep');
}

/**
 * Changes the theme behind a sweep that opens from `origin`'s control.
 *
 * @param origin  The option that was chosen; the ring opens from the control it is in.
 * @param change  Changes the theme, synchronously (`flushSync` a state
 *                update): it runs inside the sweep's view transition.
 * @returns false when nothing plays and `change` was not called.
 */
export function sweepTheme(origin: Element, change: () => void): boolean {
  if (!sweep || !canSweep()) return false;
  const control = origin.closest('[role="radiogroup"]') ?? origin;
  return sweep.sweepPage({
    ...sweep.sweepFrom(control, 'center'),
    work: Promise.resolve(),
    change,
  });
}
