import {
  cardPictureFor,
  navigateToSetFromCard,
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
  card.innerHTML = '<div><img alt="" /></div><h3>Bonsai Tree</h3>';
  document.body.append(card);
  return card;
}

describe('route transitions', () => {
  afterEach(() => {
    jest.useRealTimers();
    document.body.innerHTML = '';
    delete document.documentElement.dataset.vtNav;
    delete document.documentElement.dataset.vtEnter;
    delete document.documentElement.dataset.vtExit;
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

  it('lists the pinned glass a navigation took away and brought in', async () => {
    const { transitions } = installViewTransitions();
    // jsdom lays nothing out: an element has boxes here unless it is `hidden`.
    const rects = jest
      .spyOn(Element.prototype, 'getClientRects')
      .mockImplementation(function (this: Element) {
        return (this.hasAttribute('hidden') ? [] : [{}]) as unknown as DOMRectList;
      });
    document.body.innerHTML =
      '<header class="vt-site-header"></header>' +
      '<div class="vt-filter-bar" hidden></div><div class="vt-filter-bar"></div>';
    const navigate = jest.fn(() => {
      document.body.innerHTML =
        '<header class="vt-site-header"></header>' +
        '<div class="vt-filter-bar" hidden></div><footer class="action-bar"></footer>';
    });

    navigateWithTransition('forward', navigate, '/set/set-1/edit');
    await Promise.resolve();
    notifyRouteCommitted();
    await transitions[0].updateCallbackDone;

    expect(document.documentElement.dataset.vtExit).toBe('filter-bar');
    expect(document.documentElement.dataset.vtEnter).toBe('action-bar');

    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(document.documentElement.dataset.vtExit).toBeUndefined();
    expect(document.documentElement.dataset.vtEnter).toBeUndefined();
    rects.mockRestore();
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

  it('opens a set inside a forward transition and remembers the card picture', async () => {
    const { transitions } = installViewTransitions();
    const opened = addCard('set-1');
    const navigate = jest.fn();
    const picture = opened.querySelector('img');
    if (!picture) throw new Error('card has no img');
    Object.defineProperty(picture, 'complete', { value: true });
    Object.defineProperty(picture, 'currentSrc', { value: 'https://example.com/bonsai-256.png' });

    navigateToSetFromCard(opened, navigate);

    expect(document.documentElement.dataset.vtNav).toBe('forward');
    expect(cardPictureFor('set-1')).toBe('https://example.com/bonsai-256.png');
    expect(cardPictureFor('set-2')).toBeNull();

    await Promise.resolve();
    expect(navigate).toHaveBeenCalledTimes(1);
    notifyRouteCommitted();
    await transitions[0].finished;
  });

  it('forgets the last card picture when a card with no loaded picture is opened', () => {
    installViewTransitions();
    const loaded = addCard('set-1');
    const picture = loaded.querySelector('img');
    if (!picture) throw new Error('card has no img');
    Object.defineProperty(picture, 'complete', { value: true });
    Object.defineProperty(picture, 'currentSrc', { value: 'https://example.com/bonsai-256.png' });
    navigateToSetFromCard(loaded, jest.fn());

    navigateToSetFromCard(addCard('set-2'), jest.fn());

    expect(cardPictureFor('set-1')).toBeNull();
    expect(cardPictureFor('set-2')).toBeNull();
  });

  it('gives no element a transition name of its own', async () => {
    const { transitions } = installViewTransitions();
    const card = addCard('set-1');

    navigateToSetFromCard(card, jest.fn());
    await Promise.resolve();
    notifyRouteCommitted();
    await transitions[0].updateCallbackDone;

    const named = Array.from(document.querySelectorAll<HTMLElement>('*')).filter(
      (element) => element.style.viewTransitionName !== ''
    );
    expect(named).toHaveLength(0);
  });
});
