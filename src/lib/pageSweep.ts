/**
 * A page that turns behind a wave: Liquid Glass UI's Sweep (`sweepPage`,
 * vendored in components/liquid-glass). A ring of color opens from under the
 * control that was used and crosses the screen, bending and blurring the page
 * as it passes, and the changed page is there behind it. Two changes use it:
 * the color mode (useUserPreferences), which changes the whole screen at once
 * and has its new page there the moment it is asked for, and the return from
 * adding a set (`navigateBehindSweep` in viewTransitions), which goes back to
 * a page the router still holds. The Home/All Sets switch used it too and
 * gave it up: the sweep waits 200ms at most for a new page, a route that has
 * to render often takes longer, and it then plays over the old view with the
 * new one cutting in under it.
 *
 * It is WebGL2 over a view transition and a chunk of its own, so it is loaded
 * in idle time by the page that has the control (`warmPageSweep`) and
 * never waited for: until it is in, and wherever it can't play (reduced
 * motion, no view transitions, plain-glass preferences, no WebGL2 or only a
 * software one), `sweepPageFrom` returns false and the caller changes the
 * page its own way.
 */
import { PLAIN_GLASS_QUERY } from '@/hooks/usePrefersPlainGlass';

type SweepModule = typeof import('@/components/liquid-glass/glass-sweep');

/**
 * How long a sweep that was started is given to turn the page (ms) before it
 * stops counting as one in progress. It turns the page within a few frames;
 * this only keeps a sweep that lost its WebGL context on the way from being
 * taken for one that is still playing.
 */
const TURN_TIMEOUT_MS = 2000;

/** Names WebGL gives a renderer that draws on the CPU. */
const SOFTWARE_RENDERER = /swiftshader|llvmpipe|software|basic render/i;

let drawnByGpu: boolean | null = null;

/**
 * Whether WebGL2 here is drawn by a GPU. On a software renderer the wave
 * covers the whole screen at a few frames a second and keeps the page it is
 * turning from arriving (measured: the other view came in two seconds late),
 * so there the page changes without it. Asked once.
 */
function hasGpu(): boolean {
  if (drawnByGpu === null) {
    const gl = document
      .createElement('canvas')
      .getContext('webgl2', { failIfMajorPerformanceCaveat: true });
    // Not every browser counts its software renderer as a caveat, so the
    // renderer's name is asked too, where the browser gives it.
    const names = gl?.getExtension('WEBGL_debug_renderer_info');
    const renderer = gl && names ? String(gl.getParameter(names.UNMASKED_RENDERER_WEBGL)) : '';
    drawnByGpu = Boolean(gl) && !SOFTWARE_RENDERER.test(renderer);
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
  }
  return drawnByGpu;
}

/** Whether a sweep could play here at all: it is not loaded for someone who would never see it. */
function canSweep(): boolean {
  return (
    typeof document.startViewTransition === 'function' &&
    !window.matchMedia('(prefers-reduced-motion: reduce)').matches &&
    !window.matchMedia(PLAIN_GLASS_QUERY).matches &&
    hasGpu()
  );
}

let sweep: SweepModule | null = null;
let loading: Promise<SweepModule | null> | null = null;
/** When a sweep that has not turned the page yet was started, or 0. */
let startedAt = 0;

/** Fetches the sweep ahead of the first use. Resolves to it, or null if it didn't load. */
export function loadPageSweep(): Promise<SweepModule | null> {
  loading ??= import('@/components/liquid-glass/glass-sweep').then(
    (loaded) => {
      sweep = loaded;
      return loaded;
    },
    () => {
      // Offline or a stale deploy: the page still changes, without the sweep.
      loading = null;
      return null;
    }
  );
  return loading;
}

/**
 * Loads the sweep and builds its WebGL programs in idle time, so the first
 * one doesn't build them mid-gesture. Call it from a page that has a control
 * a sweep opens from.
 *
 * @returns what stops it.
 */
export function warmPageSweep(): () => void {
  if (!canSweep()) return () => undefined;
  let stop: (() => void) | null = null;
  let cancelled = false;
  void loadPageSweep().then((loaded) => {
    // No control is handed over: with one, the kit also pictures the page for
    // a lean that a sweep from a press never plays.
    if (loaded && !cancelled) stop = loaded.warmSweep(undefined, 'center');
  });
  return () => {
    cancelled = true;
    stop?.();
  };
}

/**
 * Whether a sweep is turning the page right now: from the call that started
 * it until its view transition is over (the mark the sweep puts on <html>).
 * Nothing else may start a view transition meanwhile, since a second one
 * ends the first.
 */
export function isSweeping(): boolean {
  if (document.documentElement.hasAttribute('data-sweep')) return true;
  return startedAt > 0 && performance.now() - startedAt < TURN_TIMEOUT_MS;
}

/**
 * Changes the page behind a sweep that opens from a control.
 *
 * @param origin  The control that was used, or the option chosen in it (the
 *                ring then opens from the whole radio group).
 * @param change  Changes the page. It runs inside the sweep's view
 *                transition: the new page has to be in the DOM when it
 *                returns (`flushSync` a state update), or when the promise it
 *                returns settles, which is waited for 200ms at most.
 * @returns false when nothing plays and `change` was not called.
 */
export function sweepPageFrom(origin: Element, change: () => unknown): boolean {
  if (!sweep || !canSweep()) return false;
  const control = origin.closest('[role="radiogroup"]') ?? origin;
  const played = sweep.sweepPage({
    ...sweep.sweepFrom(control, 'center'),
    work: Promise.resolve(),
    change: () => {
      startedAt = 0;
      return change();
    },
  });
  if (played) startedAt = performance.now();
  return played;
}
