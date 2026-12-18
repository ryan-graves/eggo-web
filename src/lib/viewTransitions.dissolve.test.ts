import { dissolveInPlace, navigateWithTransition, notifyRouteCommitted } from './viewTransitions';

// Kept apart from the route-transition tests: the module counts the
// transitions still playing, and some of those tests end with one unfinished.

interface FakeTransition {
  updateCallbackDone: Promise<void>;
  finished: Promise<void>;
  skipTransition: jest.Mock;
}

/** A stand-in for the browser API: runs the update callback, then "finishes". */
function installViewTransitions(): { transitions: FakeTransition[] } {
  const transitions: FakeTransition[] = [];
  document.startViewTransition = ((update: () => void | Promise<void>) => {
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

/** Lets a finished transition's bookkeeping run. */
async function settle(transition: FakeTransition): Promise<void> {
  await transition.finished;
  await Promise.resolve();
  await Promise.resolve();
}

describe('dissolving a change in place', () => {
  afterEach(() => {
    delete document.documentElement.dataset.vtNav;
    // @ts-expect-error -- removing the stand-in between tests
    delete document.startViewTransition;
  });

  it('leaves the change to its caller where the API is missing', () => {
    const update = jest.fn();

    expect(dissolveInPlace(update)).toBe(false);
    expect(update).not.toHaveBeenCalled();
    expect(document.documentElement.dataset.vtNav).toBeUndefined();
  });

  it('applies the change inside a transition, then clears its mark', async () => {
    const { transitions } = installViewTransitions();
    const update = jest.fn();

    expect(dissolveInPlace(update)).toBe(true);
    expect(document.documentElement.dataset.vtNav).toBe('dissolve');

    await settle(transitions[0]);

    expect(update).toHaveBeenCalledTimes(1);
    expect(document.documentElement.dataset.vtNav).toBeUndefined();
  });

  it('marks a view switch as one, so the toggle can stay live through it', async () => {
    const { transitions } = installViewTransitions();

    expect(dissolveInPlace(jest.fn(), 'switch')).toBe(true);
    expect(document.documentElement.dataset.vtNav).toBe('switch');

    await settle(transitions[0]);
  });

  it('does not start over a route transition that is still playing', async () => {
    const { transitions } = installViewTransitions();
    navigateWithTransition('forward', jest.fn(), '/settings');
    const update = jest.fn();

    expect(dissolveInPlace(update)).toBe(false);
    expect(update).not.toHaveBeenCalled();
    expect(transitions).toHaveLength(1);
    expect(document.documentElement.dataset.vtNav).toBe('forward');

    await Promise.resolve();
    notifyRouteCommitted();
    await settle(transitions[0]);

    // Once it has finished, a change in place can dissolve again.
    expect(dissolveInPlace(update)).toBe(true);
    await settle(transitions[1]);
  });
});
