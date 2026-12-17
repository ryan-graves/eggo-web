/**
 * Route changes animated with the View Transitions API.
 *
 * Two things happen on a navigation that goes through here:
 *
 * - The page fades through: the old page fades out as the new one fades in
 *   (`data-vt-nav` on <html> picks the timing in globals.css).
 * - Between a set's card and its detail page, the picture and the name morph.
 *   The detail page carries the two names (`active-set-image`,
 *   `active-set-name`) statically; on the list only the one card involved gets
 *   them, for the length of the transition. Naming every card at once would
 *   give the browser duplicate names, and it would skip the transition.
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

export const SET_IMAGE_VT_NAME = 'active-set-image';
export const SET_NAME_VT_NAME = 'active-set-name';

export type RouteTransitionKind = 'forward' | 'back';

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

/** The picture of the card last opened, as the browser has it loaded. */
let morphPicture: { setId: string; src: string } | null = null;

/**
 * The card picture a set's detail page can show at once, if the page was
 * reached from that set's card. It is the exact URL the card rendered, so it
 * comes from the browser's memory cache without a request.
 */
export function morphPictureFor(setId: string): string | null {
  return morphPicture?.setId === setId ? morphPicture.src : null;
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

function clearSetNames(): void {
  document.querySelectorAll<HTMLElement>('[data-vt-image], [data-vt-name]').forEach((element) => {
    element.style.viewTransitionName = '';
  });
}

function nameSetParts(card: HTMLElement): void {
  const image = card.querySelector<HTMLElement>('[data-vt-image]');
  const name = card.querySelector<HTMLElement>('[data-vt-name]');
  if (image) image.style.viewTransitionName = SET_IMAGE_VT_NAME;
  if (name) name.style.viewTransitionName = SET_NAME_VT_NAME;
}

/** Everything that floats over the content is glass (DESIGN.md › Materials). */
const FLOATING_CHROME = '.glass-host, .glass-regular, .glass-thick';

/**
 * Whether a card's picture can take part in a morph: on screen, and not tucked
 * under the sticky header, the filter bar or the public banner. A named
 * element is drawn above the rest of the page while it travels, so a picture
 * that starts or ends under one of those bars would jump in front of it.
 * Worked out from boxes rather than hit-testing, which answers with the root
 * element for as long as a transition is running.
 */
function hasClearPicture(card: HTMLElement): boolean {
  const picture = card.querySelector<HTMLElement>('[data-vt-image]');
  if (!picture) return false;
  const box = picture.getBoundingClientRect();
  if (box.width === 0 || box.bottom <= 0 || box.top >= window.innerHeight) return false;

  return Array.from(document.querySelectorAll<HTMLElement>(FLOATING_CHROME)).every((chrome) => {
    const bar = chrome.getBoundingClientRect();
    const apart =
      bar.width === 0 ||
      bar.bottom <= box.top ||
      bar.top >= box.bottom ||
      bar.right <= box.left ||
      bar.left >= box.right;
    return apart;
  });
}

/**
 * Coming back from a set's page: name that set's card on the list we arrived
 * at, so the picture settles back into it. Without a card in the clear, the
 * page just fades.
 */
function nameCardForSet(setId: string): void {
  const selector = `a[href$="/set/${CSS.escape(setId)}"]`;
  const card = Array.from(document.querySelectorAll<HTMLElement>(selector)).find(hasClearPicture);
  if (card) nameSetParts(card);
}

function run(kind: RouteTransitionKind, navigate: () => void, afterCommit?: () => void): void {
  const root = document.documentElement;
  root.dataset.vtNav = kind;

  let committed = false;
  const transition = document.startViewTransition(async () => {
    const commit = waitForRouteCommit();
    navigate();
    committed = await commit;
    if (committed) afterCommit?.();
  });

  // Not in time: both snapshots would be the old page, fading out and back in.
  transition.updateCallbackDone.then(() => {
    if (!committed) transition.skipTransition();
  });

  transition.finished.finally(() => {
    if (root.dataset.vtNav === kind) delete root.dataset.vtNav;
    clearSetNames();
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

  // A card can still hold a name if the page it sat on was restored from
  // Next's client cache mid-transition; two elements with one name would make
  // the browser skip this transition.
  clearSetNames();

  const leavingSet = kind === 'back' ? SET_DETAIL_PATH.exec(window.location.pathname) : null;
  run(kind, navigate, leavingSet ? () => nameCardForSet(leavingSet[1]) : undefined);
}

/**
 * Opens a set from its card: the card's picture and name grow into the detail
 * page's (when the picture is in the clear; otherwise the page just fades).
 *
 * @param card      The card's root element (the `<a>` from next/link); its
 *                  `data-vt-image` and `data-vt-name` descendants are named.
 * @param navigate  Performs the route change.
 */
export function navigateWithSetMorph(card: HTMLElement, navigate: () => void): void {
  const setId = SET_DETAIL_PATH.exec(card.getAttribute('href') ?? '')?.[1];
  const picture = card.querySelector<HTMLImageElement>('[data-vt-image] img');
  morphPicture =
    setId && picture?.complete && picture.currentSrc ? { setId, src: picture.currentSrc } : null;

  if (!canTransition()) {
    navigate();
    return;
  }

  clearSetNames();
  if (hasClearPicture(card)) nameSetParts(card);
  // Once the detail page is in, the card may live on in Next's client cache;
  // its names must be gone before the new page is captured.
  run('forward', navigate, () => {
    if (!card.isConnected) return;
    card.querySelectorAll<HTMLElement>('[data-vt-image], [data-vt-name]').forEach((element) => {
      element.style.viewTransitionName = '';
    });
  });
}
