import {
  SET_IMAGE_VT_NAME,
  SET_NAME_VT_NAME,
  morphPictureFor,
  navigateWithSetMorph,
  navigateWithTransition,
  notifyRouteCommitted,
} from './viewTransitions';

interface FakeTransition {
  updateCallbackDone: Promise<void>;
  finished: Promise<void>;
  skipTransition: jest.Mock;
}

/** A stand-in for the browser API: runs the update callback, then "finishes". */
function installViewTransitions(): { transitions: FakeTransition[] } {
  const transitions: FakeTransition[] = [];
  document.startViewTransition = ((update: () => Promise<void>) => {
    const updateCallbackDone = Promise.resolve().then(update);
    const transition: FakeTransition = {
      updateCallbackDone,
      finished: updateCallbackDone.then(() => undefined),
      skipTransition: jest.fn(),
    };
    transitions.push(transition);
    return transition;
  }) as unknown as typeof document.startViewTransition;
  return { transitions };
}

function addCard(setId: string): HTMLAnchorElement {
  const card = document.createElement('a');
  card.setAttribute('href', `/set/${setId}`);
  card.innerHTML = '<div data-vt-image><img alt="" /></div><h3 data-vt-name>Bonsai Tree</h3>';
  document.body.append(card);
  const picture = card.querySelector<HTMLElement>('[data-vt-image]');
  if (!picture) throw new Error('card has no picture');
  // jsdom has no layout; give the picture a box inside the window.
  picture.getBoundingClientRect = () => new DOMRect(100, 200, 160, 160);
  return card;
}

const nameOf = (card: HTMLElement, part: string): string =>
  card.querySelector<HTMLElement>(`[data-vt-${part}]`)?.style.viewTransitionName ?? '';

describe('route transitions', () => {
  afterEach(() => {
    jest.useRealTimers();
    document.body.innerHTML = '';
    delete document.documentElement.dataset.vtNav;
    // @ts-expect-error -- removing the stand-in between tests
    delete document.startViewTransition;
  });

  it('navigates plainly where the API is missing', () => {
    const navigate = jest.fn();

    navigateWithTransition('forward', navigate, '/settings');

    expect(navigate).toHaveBeenCalledTimes(1);
    expect(document.documentElement.dataset.vtNav).toBeUndefined();
  });

  it('navigates plainly when the pathname stays the same', () => {
    const { transitions } = installViewTransitions();
    const navigate = jest.fn();

    navigateWithTransition('forward', navigate, `${window.location.pathname}?theme=Icons`);

    expect(navigate).toHaveBeenCalledTimes(1);
    expect(transitions).toHaveLength(0);
  });

  it('holds the transition until the new route is in, then clears its mark', async () => {
    const { transitions } = installViewTransitions();
    const navigate = jest.fn();

    navigateWithTransition('forward', navigate, '/settings');
    expect(document.documentElement.dataset.vtNav).toBe('forward');

    await Promise.resolve();
    expect(navigate).toHaveBeenCalledTimes(1);

    notifyRouteCommitted();
    await transitions[0].finished;
    await Promise.resolve();

    expect(transitions[0].skipTransition).not.toHaveBeenCalled();
    expect(document.documentElement.dataset.vtNav).toBeUndefined();
  });

  it('drops the transition when the route does not arrive in time', async () => {
    jest.useFakeTimers();
    const { transitions } = installViewTransitions();

    navigateWithTransition('forward', jest.fn(), '/settings');
    await Promise.resolve();
    jest.advanceTimersByTime(1000);
    await transitions[0].updateCallbackDone;
    await Promise.resolve();

    expect(transitions[0].skipTransition).toHaveBeenCalledTimes(1);
  });

  it('names only the opened card, and remembers its picture for the detail page', async () => {
    const { transitions } = installViewTransitions();
    const opened = addCard('set-1');
    const other = addCard('set-2');
    const picture = opened.querySelector('img');
    if (!picture) throw new Error('card has no img');
    Object.defineProperty(picture, 'complete', { value: true });
    Object.defineProperty(picture, 'currentSrc', { value: 'https://example.com/bonsai-256.png' });

    navigateWithSetMorph(opened, jest.fn());

    expect(nameOf(opened, 'image')).toBe(SET_IMAGE_VT_NAME);
    expect(nameOf(opened, 'name')).toBe(SET_NAME_VT_NAME);
    expect(nameOf(other, 'image')).toBe('');
    expect(morphPictureFor('set-1')).toBe('https://example.com/bonsai-256.png');
    expect(morphPictureFor('set-2')).toBeNull();

    await Promise.resolve();
    notifyRouteCommitted();
    await transitions[0].finished;
    await Promise.resolve();

    expect(nameOf(opened, 'image')).toBe('');
  });

  it('leaves a card unnamed when its picture sits under floating chrome', () => {
    installViewTransitions();
    const card = addCard('set-1');
    const bar = document.createElement('div');
    bar.className = 'glass-host';
    bar.getBoundingClientRect = () => new DOMRect(0, 0, 1280, 220);
    document.body.append(bar);

    navigateWithSetMorph(card, jest.fn());

    expect(nameOf(card, 'image')).toBe('');
  });

  it('names the card of the set being left when going back', async () => {
    const { transitions } = installViewTransitions();
    window.history.replaceState(null, '', '/set/set-1');
    const card = addCard('set-1');

    navigateWithTransition('back', () => window.history.replaceState(null, '', '/all'), '/all');
    await Promise.resolve();
    notifyRouteCommitted();
    await transitions[0].updateCallbackDone;

    expect(nameOf(card, 'image')).toBe(SET_IMAGE_VT_NAME);

    await transitions[0].finished;
    await Promise.resolve();
    expect(nameOf(card, 'image')).toBe('');
  });
});
