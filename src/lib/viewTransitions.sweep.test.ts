import { dissolveInPlace, navigateBehindSweep, notifyRouteCommitted } from './viewTransitions';

const mockIsSweeping = jest.fn();
const mockSweepPageFrom = jest.fn();

jest.mock('./pageSweep', () => ({
  isSweeping: () => mockIsSweeping(),
  sweepPageFrom: (...args: unknown[]) => mockSweepPageFrom(...args),
}));

describe('a navigation behind a sweep', () => {
  const startViewTransition = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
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

  it('opens from the control and navigates inside the sweep', async () => {
    const button = document.createElement('button');
    mockSweepPageFrom.mockReturnValue(true);
    const navigate = jest.fn();

    navigateBehindSweep(button, 'back', navigate);

    expect(mockSweepPageFrom).toHaveBeenCalledWith(button, expect.any(Function));
    expect(navigate).not.toHaveBeenCalled();
    expect(startViewTransition).not.toHaveBeenCalled();

    // The sweep turns the page: the route change starts, and the sweep is
    // handed something to wait on until the route is in.
    const turned = mockSweepPageFrom.mock.calls[0][1]();
    expect(navigate).toHaveBeenCalledTimes(1);
    notifyRouteCommitted();
    await expect(turned).resolves.toBe(true);
  });

  it('is an ordinary transition where the sweep declines', () => {
    mockSweepPageFrom.mockReturnValue(false);

    navigateBehindSweep(document.createElement('button'), 'back', jest.fn());

    expect(startViewTransition).toHaveBeenCalledTimes(1);
    expect(document.documentElement.dataset.vtNav).toBe('back');
  });

  it('is an ordinary transition with no control to open from', () => {
    navigateBehindSweep(null, 'back', jest.fn());

    expect(mockSweepPageFrom).not.toHaveBeenCalled();
    expect(startViewTransition).toHaveBeenCalledTimes(1);
  });
});

describe('a change in place while the color mode sweep plays', () => {
  beforeEach(() => {
    document.startViewTransition = jest.fn() as unknown as typeof document.startViewTransition;
    window.matchMedia = jest.fn().mockReturnValue({ matches: false });
  });

  afterEach(() => {
    // @ts-expect-error -- removing the stand-in between tests
    delete document.startViewTransition;
  });

  it('is left to its caller: a second transition would end the sweep', () => {
    mockIsSweeping.mockReturnValue(true);
    const update = jest.fn();

    expect(dissolveInPlace(update)).toBe(false);

    expect(update).not.toHaveBeenCalled();
    expect(document.startViewTransition).not.toHaveBeenCalled();
  });
});
