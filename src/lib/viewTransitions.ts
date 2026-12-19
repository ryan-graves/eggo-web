/**
 * Route changes animated with the View Transitions API.
 *
 * A navigation that goes through here fades through: the old page fades out
 * as the new one fades in (`data-vt-nav` on <html> picks the timing in
 * globals.css). A change that stays on the same page (a skeleton handing over
 * to the content it stood in for, the Home/All Sets switch) dissolves instead:
 * the two are mixed so whatever they share, the header above all, never
 * dims. Either way that is the whole animation, on purpose: nothing travels
 * between the two pages. A set's picture and name used to fly from the card
 * to the set page, and with the page cross-fading under them it read as
 * several unrelated movements at once.
 *
 * The one flourish is the return from adding a set, which turns the page
 * behind a sweep from the Add Set button where one can play
 * (`navigateBehindSweep`).
 *
 * A view transition captures the new page when the update callback settles, so
 * the callback has to wait for the route to actually render. `router.push`
 * returns at once and React commits the new route later;
 * `notifyRouteCommitted` (called by NavigationLoadingProvider from a layout
 * effect on the pathname) is what tells us it has.
 *
 * Browsers without the API, and `prefers-reduced-motion`, get a plain
 * navigation. So do the browser's own back and forward, which never come
 * through here (iOS Safari animates its swipe-back itself).
 */

import { isSweeping, sweepPageFrom } from './pageSweep';

/**
 * `dissolve` is a change in place (a skeleton handing over to its content).
 * `switch` is the same dissolve for the Home/All Sets toggle, which stays
 * live through it instead of being pictured with the page (ViewToggle).
 * `theme` is a change of color mode: the new one opens out over the old from
 * a point on the page (useUserPreferences).
 */
export type RouteTransitionKind = 'forward' | 'back' | 'dissolve' | 'switch' | 'theme';

/**
 * How long the old page is held (frozen) waiting for the new route. A
 * prefetched route commits within a frame or two. One that has to be fetched
 * first can take longer than anyone should stare at a frozen page, so past
 * this the transition is dropped and the navigation carries on as a plain one,
 * progress bar and all.
 */
const ROUTE_COMMIT_TIMEOUT_MS = 300;

/** `/set/<id>` and `/share/<token>/set/<id>`, but not `/set/<id>/edit`. */
const SET_DETAIL_PATH = /\/set\/([^/]+)$/;

let settleRouteCommit: (() => void) | null = null;

/** Transitions started here that are still playing. */
let running = 0;

/**
 * The pinned glass that is pictured on its own during a transition, by the
 * global class that names it (globals.css › Pinned glass): class → name.
 */
const PINNED_GLASS: Record<string, string> = {
  'vt-site-header': 'site-header',
  'vt-filter-bar': 'filter-bar',
  'vt-public-banner': 'public-banner',
  'action-bar': 'action-bar',
};

/** The picture of the card last opened, as the browser has it loaded. */
let cardPicture: { setId: string; src: string } | null = null;

/**
 * The card picture a set's detail page can show at once, if the page was
 * reached from that set's card. It is the exact URL the card rendered, so it
 * comes from the browser's memory cache without a request, and the page
 * fades in with its picture already there.
 */
export function cardPictureFor(setId: string): string | null {
  return cardPicture?.setId === setId ? cardPicture.src : null;
}

/** The pathname changed and the new route's DOM is in place. */
export function notifyRouteCommitted(): void {
  settleRouteCommit?.();
}

/** Resolves true once the new route is in, false if it didn't arrive in time. */
function waitForRouteCommit(): Promise<boolean> {
  return new Promise((resolve) => {
    const settle = (committed: boolean): void => {
      window.clearTimeout(timer);
      settleRouteCommit = null;
      resolve(committed);
    };
    const timer = window.setTimeout(() => settle(false), ROUTE_COMMIT_TIMEOUT_MS);
    settleRouteCommit = () => settle(true);
  });
}

function canTransition(): boolean {
  return (
    typeof document !== 'undefined' &&
    typeof document.startViewTransition === 'function' &&
    !window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

/** The names of the pinned glass on the page right now. */
function pinnedGlassShown(): Set<string> {
  const shown = new Set<string>();
  for (const [className, name] of Object.entries(PINNED_GLASS)) {
    for (const element of document.getElementsByClassName(className)) {
      // `display: none` (SetList keeps two filter bars and shows one) has no boxes.
      if (element.getClientRects().length > 0) shown.add(name);
    }
  }
  return shown;
}

/**
 * Tells the CSS which pinned glass the change brought in or took away
 * (`data-vt-enter` / `data-vt-exit` on <html>, space-separated names). Such a
 * surface is on one side of the transition only, and its blur has to fade
 * with it rather than sit over the other page at full strength. Called once
 * the new page is in, before it is pictured.
 */
function markPinnedGlassChanges(before: Set<string>): void {
  const after = pinnedGlassShown();
  const entered = [...after].filter((name) => !before.has(name));
  const exited = [...before].filter((name) => !after.has(name));
  const root = document.documentElement;
  if (entered.length > 0) root.dataset.vtEnter = entered.join(' ');
  if (exited.length > 0) root.dataset.vtExit = exited.join(' ');
}

/** Marks <html> with the kind for as long as the transition plays. */
function track(kind: RouteTransitionKind, transition: ViewTransition): void {
  const root = document.documentElement;
  root.dataset.vtNav = kind;
  running += 1;
  transition.finished
    .catch(() => {
      // Rejects only when the update itself threw, which its caller sees.
    })
    .finally(() => {
      running -= 1;
      if (running === 0) {
        delete root.dataset.vtNav;
        delete root.dataset.vtEnter;
        delete root.dataset.vtExit;
      }
    });
}

function run(kind: RouteTransitionKind, navigate: () => void): void {
  let committed = false;
  // The kind goes on <html> before the old page is captured.
  document.documentElement.dataset.vtNav = kind;
  const glassBefore = pinnedGlassShown();
  const transition = document.startViewTransition(async () => {
    const commit = waitForRouteCommit();
    navigate();
    committed = await commit;
    markPinnedGlassChanges(glassBefore);
  });
  track(kind, transition);

  // Not in time: both snapshots would be the old page, fading out and back in.
  transition.updateCallbackDone.then(() => {
    if (!committed) transition.skipTransition();
  });
}

/**
 * Runs a navigation inside a view transition.
 *
 * @param kind      `forward` for going deeper, `back` for returning.
 * @param navigate  Performs the route change, e.g. `() => router.push(href)`.
 * @param href      Where it goes, when known. A navigation that keeps the
 *                  pathname (only the query changes) never reports a commit,
 *                  so it is run without a transition.
 */
export function navigateWithTransition(
  kind: RouteTransitionKind,
  navigate: () => void,
  href?: string
): void {
  const samePath =
    href !== undefined && new URL(href, window.location.href).pathname === window.location.pathname;
  if (!canTransition() || samePath) {
    navigate();
    return;
  }

  run(kind, navigate);
}

/**
 * Runs a navigation behind a sweep that opens from the control that caused
 * it (lib/pageSweep), for the rare step that deserves one: a set added. Where
 * no sweep plays it is an ordinary transition of `kind`.
 *
 * The sweep waits 200ms at most for the route, then plays over the old page
 * and lets the new one come in under it, so keep this to a route that is
 * prefetched and to a step taken once in a while. The Home/All Sets toggle
 * used it and gave it up.
 *
 * @param origin    The control the sweep opens from; null for none.
 * @param kind      The transition to fall back to.
 * @param navigate  Performs the route change.
 * @param href      Where it goes, when known (see `navigateWithTransition`).
 */
export function navigateBehindSweep(
  origin: Element | null,
  kind: RouteTransitionKind,
  navigate: () => void,
  href?: string
): void {
  const viaSweep =
    origin !== null &&
    canTransition() &&
    sweepPageFrom(origin, () => {
      const commit = waitForRouteCommit();
      navigate();
      return commit;
    });
  if (!viaSweep) navigateWithTransition(kind, navigate, href);
}

/**
 * Dissolves the page from what it shows now into what `update` makes of it,
 * for a change that isn't a navigation: a skeleton handing over to its
 * content, or a view switched in place.
 *
 * @param update  Applies the change, synchronously (`flushSync` a state
 *                update): the new page is pictured as soon as it returns.
 * @param kind    `switch` when the view toggle made the change, `theme` when
 *                it is the color mode.
 * @returns false when no transition was started and `update` was not called
 *          (no API, reduced motion, or another transition or the color
 *          mode's sweep already playing, in which case the change shows
 *          inside that one). The caller then applies the change itself.
 */
export function dissolveInPlace(
  update: () => void,
  kind: 'dissolve' | 'switch' | 'theme' = 'dissolve'
): boolean {
  if (!canTransition() || running > 0 || isSweeping()) return false;

  // The kind goes on <html> before the old page is captured.
  document.documentElement.dataset.vtNav = kind;
  const glassBefore = pinnedGlassShown();
  track(
    kind,
    document.startViewTransition(() => {
      update();
      markPinnedGlassChanges(glassBefore);
    })
  );
  return true;
}

/**
 * Opens a set from its card. The page fades through like any other; the card's
 * picture is remembered so the set page can show it straight away.
 *
 * @param card      The card's root element (the `<a>` from next/link).
 * @param navigate  Performs the route change.
 */
export function navigateToSetFromCard(card: HTMLElement, navigate: () => void): void {
  const setId = SET_DETAIL_PATH.exec(card.getAttribute('href') ?? '')?.[1];
  const picture = card.querySelector<HTMLImageElement>('img');
  cardPicture =
    setId && picture?.complete && picture.currentSrc ? { setId, src: picture.currentSrc } : null;

  navigateWithTransition('forward', navigate, card.getAttribute('href') ?? undefined);
}
