import {
  VIEW_TOGGLE_CLASS,
  dissolveInPlace,
  navigateWithTransition,
  notifyRouteCommitted,
} from './viewTransitions';

const mockSweepPageFrom = jest.fn();
const mockIsSweeping = jest.fn();

jest.mock('./pageSweep', () => ({
  sweepPageFrom: (...args: unknown[]) => mockSweepPageFrom(...args),
  isSweeping: () => mockIsSweeping(),
}));

/** Puts a view toggle on the page, displayed or not. */
function addToggle(displayed: boolean): HTMLElement {
  const toggle = document.createElement('div');
  toggle.className = VIEW_TOGGLE_CLASS;
  toggle.getClientRects = () => (displayed ? [{}] : []) as unknown as DOMRectList;
  document.body.append(toggle);
  return toggle;
}

describe('a view switch behind a sweep', () => {
  const startViewTransition = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    document.body.replaceChildren();
    mockIsSweeping.mockReturnValue(false);
    startViewTransition.mockReturnValue({
      updateCallbackDone: Promise.resolve(),
      finished: Promise.resolve(),
      skipTransition: jest.fn(),
    });
    document.startViewTransition =
      startViewTransition as unknown as typeof document.startViewTransition;
    window.matchMedia = jest.fn().mockReturnValue({ matches: false });
  });

  afterEach(() => {
    // @ts-expect-error -- removing the stand-in between tests
    delete document.startViewTransition;
  });

  it('opens from the view toggle and navigates inside the sweep', async () => {
    const toggle = addToggle(true);
    mockSweepPageFrom.mockReturnValue(true);
    const navigate = jest.fn();

    navigateWithTransition('switch', navigate, '/all');

    expect(mockSweepPageFrom).toHaveBeenCalledWith(toggle, expect.any(Function));
    expect(navigate).not.toHaveBeenCalled();
    expect(startViewTransition).not.toHaveBeenCalled();

    // The sweep turns the page: the route change starts, and the sweep is
    // handed something to wait on until the route is in.
    const turned = mockSweepPageFrom.mock.calls[0][1]();
    expect(navigate).toHaveBeenCalledTimes(1);
    notifyRouteCommitted();
    await expect(turned).resolves.toBe(true);
  });

  it('dissolves instead where the sweep declines', () => {
    addToggle(true);
    mockSweepPageFrom.mockReturnValue(false);

    navigateWithTransition('switch', jest.fn(), '/all');

    expect(startViewTransition).toHaveBeenCalledTimes(1);
    expect(document.documentElement.dataset.vtNav).toBe('switch');
  });

  it('does not sweep from a toggle that is not displayed', () => {
    addToggle(false);

    navigateWithTransition('switch', jest.fn(), '/all');

    expect(mockSweepPageFrom).not.toHaveBeenCalled();
    expect(startViewTransition).toHaveBeenCalledTimes(1);
  });

  it('keeps the sweep for the switch: other navigations fade as before', () => {
    addToggle(true);

    navigateWithTransition('forward', jest.fn(), '/set/1');

    expect(mockSweepPageFrom).not.toHaveBeenCalled();
  });
});

describe('a change in place while a sweep plays', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    document.body.replaceChildren();
    document.startViewTransition = jest.fn() as unknown as typeof document.startViewTransition;
    window.matchMedia = jest.fn().mockReturnValue({ matches: false });
  });

  afterEach(() => {
    // @ts-expect-error -- removing the stand-in between tests
    delete document.startViewTransition;
  });

  it('switches a view in place behind a sweep', () => {
    const toggle = addToggle(true);
    mockIsSweeping.mockReturnValue(false);
    mockSweepPageFrom.mockReturnValue(true);
    const update = jest.fn();

    expect(dissolveInPlace(update, 'switch')).toBe(true);

    expect(mockSweepPageFrom).toHaveBeenCalledWith(toggle, update);
    expect(document.startViewTransition).not.toHaveBeenCalled();
  });

  it('leaves a change to its caller: a second transition would end the sweep', () => {
    mockIsSweeping.mockReturnValue(true);
    const update = jest.fn();

    expect(dissolveInPlace(update)).toBe(false);

    expect(update).not.toHaveBeenCalled();
    expect(document.startViewTransition).not.toHaveBeenCalled();
  });
});
